import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteFacebookSession,
  getFacebookSession,
  getRedirectUri,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveFacebookSession,
} from './server/oauthHelpers.ts';
import {
  analyzeTuitionPosts,
  formatGeminiError,
  trainMatchingProfile,
} from './server/gemini.ts';
import { isFacebookHost, validatePublicFetchUrl } from './server/urlSafety.ts';
import type { TutorProfile } from './src/types.ts';

const META_GRAPH_VERSION = 'v21.0';
const META_AUTHORIZE_URL = `https://www.facebook.com/${META_GRAPH_VERSION}/dialog/oauth`;
const META_TOKEN_URL = `https://graph.facebook.com/${META_GRAPH_VERSION}/oauth/access_token`;
const META_GRAPH_BASE = `https://graph.facebook.com/${META_GRAPH_VERSION}`;
// Standard Meta scopes for reading user-managed Pages and profile identity
const META_SCOPES = ['public_profile', 'pages_show_list', 'pages_read_engagement'];

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

// --- Facebook / Meta OAuth 2.0 ---

app.get('/api/auth/facebook/url', (_req, res) => {
  const clientId = process.env['FACEBOOK_CLIENT_ID'];
  if (!clientId) {
    res.status(400).json({
      error:
        'Facebook App credentials are not configured yet. Add FACEBOOK_CLIENT_ID and FACEBOOK_CLIENT_SECRET in Settings > Secrets.',
    });
    return;
  }

  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getRedirectUri('/auth/callback'),
    response_type: 'code',
    scope: META_SCOPES.join(','),
    state,
  });

  res.json({ url: `${META_AUTHORIZE_URL}?${params.toString()}` });
});

app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const errorDesc =
    typeof req.query['error_description'] === 'string'
      ? req.query['error_description']
      : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code || !consumeOAuthState(state, stateNonce)) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, errorDesc || error || 'Invalid OAuth state'));
    return;
  }

  try {
    const clientId = process.env['FACEBOOK_CLIENT_ID'] || '';
    const clientSecret = process.env['FACEBOOK_CLIENT_SECRET'] || '';

    const tokenUrl = new URL(META_TOKEN_URL);
    tokenUrl.searchParams.set('client_id', clientId);
    tokenUrl.searchParams.set('redirect_uri', getRedirectUri('/auth/callback'));
    tokenUrl.searchParams.set('client_secret', clientSecret);
    tokenUrl.searchParams.set('code', code);

    const tokenResp = await fetch(tokenUrl.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      error?: { message?: string };
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error?.message || 'Facebook token exchange failed.');
    }

    let userId: string | undefined;
    let userName: string | undefined;
    try {
      const meResp = await fetch(
        `${META_GRAPH_BASE}/me?fields=id,name&access_token=${encodeURIComponent(tokenData.access_token)}`,
      );
      if (meResp.ok) {
        const me = (await meResp.json()) as { id?: string; name?: string };
        userId = me.id;
        userName = me.name;
      }
    } catch {
      // Non-fatal; session still succeeds
    }

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveFacebookSession(sessionId, {
      accessToken: tokenData.access_token,
      userId,
      userName,
      scopes: META_SCOPES,
    });

    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('Facebook OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'Facebook token exchange failed.'));
  }
});

app.get('/api/auth/facebook/status', async (req, res) => {
  const configured = Boolean(
    process.env['FACEBOOK_CLIENT_ID'] && process.env['FACEBOOK_CLIENT_SECRET'],
  );
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getFacebookSession(sid);

  if (!session) {
    res.json({
      configured,
      connected: false,
      scopes: META_SCOPES,
      groupsNote:
        'Meta deprecated the third-party Groups API in 2024. Connected accounts can sync authorized Pages automatically; for Facebook Groups, use Paste Posts or Export Upload.',
    });
    return;
  }

  let pages: Array<{ id: string; name: string; category?: string }> = [];
  try {
    const pagesResp = await fetch(
      `${META_GRAPH_BASE}/me/accounts?fields=id,name,category&limit=25&access_token=${encodeURIComponent(session.accessToken)}`,
    );
    if (pagesResp.ok) {
      const payload = (await pagesResp.json()) as {
        data?: Array<{ id: string; name: string; category?: string }>;
      };
      pages = Array.isArray(payload.data) ? payload.data : [];
    }
  } catch {
    // Keep empty list on transient Graph API errors
  }

  res.json({
    configured,
    connected: true,
    userName: session.userName,
    userId: session.userId,
    scopes: session.scopes ?? META_SCOPES,
    pages,
    groupsNote:
      'Meta restricts third-party access to Group feeds. Managed Pages sync directly below; paste or import recent posts for Groups.',
  });
});

app.post('/api/auth/facebook/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteFacebookSession(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

app.post('/api/facebook/sync', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getFacebookSession(sid);
  if (!session) {
    res.status(401).json({
      error: 'Connect your Facebook account in Permissions before syncing Pages via Graph API.',
    });
    return;
  }

  const pageId = typeof req.body?.pageId === 'string' ? req.body.pageId.trim() : '';
  if (!pageId || !/^[0-9]+$/.test(pageId)) {
    res.status(400).json({ error: 'A valid numeric Facebook Page ID is required.' });
    return;
  }

  try {
    // Lookup page access token if user manages this page
    const accountsResp = await fetch(
      `${META_GRAPH_BASE}/me/accounts?fields=id,name,access_token&access_token=${encodeURIComponent(session.accessToken)}`,
    );
    const accountsData = (await accountsResp.json()) as {
      data?: Array<{ id: string; name: string; access_token?: string }>;
      error?: { message?: string };
    };
    const matchedPage = accountsData.data?.find((p) => p.id === pageId);
    const readToken = matchedPage?.access_token || session.accessToken;

    const feedResp = await fetch(
      `${META_GRAPH_BASE}/${encodeURIComponent(pageId)}/posts?fields=id,message,created_time,permalink_url&limit=15&access_token=${encodeURIComponent(readToken)}`,
    );
    const feedData = (await feedResp.json()) as {
      data?: Array<{ id: string; message?: string; created_time?: string; permalink_url?: string }>;
      error?: { message?: string };
    };
    if (!feedResp.ok || feedData.error) {
      res.status(400).json({
        error:
          feedData.error?.message ||
          'Meta Graph API declined access to this Page feed. Ensure the Page grants pages_read_engagement.',
      });
      return;
    }

    const posts = (feedData.data ?? [])
      .map((item) => item.message?.trim() || '')
      .filter((msg) => msg.length >= 15);

    res.json({
      posts,
      count: posts.length,
      pageName: matchedPage?.name || `Page ${pageId}`,
    });
  } catch (err) {
    console.error('Facebook sync error:', err);
    res.status(500).json({ error: 'Could not reach Meta Graph API right now.' });
  }
});

// --- SSRF-Safe Public URL / RSS Probe ---

app.post('/api/sources/fetch-public', async (req, res) => {
  const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
  const check = validatePublicFetchUrl(rawUrl);
  if (!check.allowed || !check.parsed) {
    res.status(400).json({ error: check.reason || 'Invalid URL.' });
    return;
  }

  if (isFacebookHost(check.parsed.hostname)) {
    res.status(422).json({
      requiresManualOrOAuth: true,
      error:
        'Facebook requires authentication and blocks direct automated scraping. Connect a managed Page via Meta OAuth in Permissions, or copy and paste recent group posts using Import Posts.',
    });
    return;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch(check.parsed.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: controller.signal,
      headers: {
        Accept: 'application/rss+xml, application/xml, text/xml, text/plain, text/html;q=0.8',
        'User-Agent': 'TutorScoutFeedReader/1.0',
      },
    });
    clearTimeout(timer);

    if (resp.status >= 300 && resp.status < 400) {
      res.status(422).json({
        requiresManualOrOAuth: true,
        error: 'This link redirected to a login or external page. Copy and paste posts directly to analyze them.',
      });
      return;
    }

    if (!resp.ok) {
      res.status(422).json({
        requiresManualOrOAuth: true,
        error: `Could not read this URL (HTTP ${resp.status}). Paste recent posts manually instead.`,
      });
      return;
    }

    const contentType = resp.headers.get('content-type') || '';
    const text = (await resp.text()).slice(0, 200_000);
    const posts: string[] = [];

    if (contentType.includes('xml') || text.includes('<item>') || text.includes('<entry>')) {
      const itemMatches = text.match(/<(?:item|entry)[\s\S]*?<\/(?:item|entry)>/gi) ?? [];
      for (const block of itemMatches.slice(0, 12)) {
        const title = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '';
        const desc =
          block.match(/<(?:description|summary|content)[^>]*>([\s\S]*?)<\/(?:description|summary|content)>/i)?.[1] ??
          '';
        const cleaned = `${title}\n${desc}`
          .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (cleaned.length >= 20) posts.push(cleaned);
      }
    } else {
      const stripped = text
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, '\n')
        .replace(/[ \t]+/g, ' ')
        .trim();
      const blocks = stripped
        .split(/\n{2,}/)
        .map((b) => b.trim())
        .filter((b) => b.length >= 40 && b.length <= 1500)
        .slice(0, 10);
      posts.push(...blocks);
    }

    res.json({ posts, count: posts.length });
  } catch (err) {
    console.error('Public feed fetch failed:', err);
    res.status(422).json({
      requiresManualOrOAuth: true,
      error: 'Could not reach that feed URL. Try pasting the recent posts directly.',
    });
  }
});

// --- Gemini AI Endpoints ---

app.post('/api/ai/analyze', async (req, res) => {
  const posts = Array.isArray(req.body?.posts)
    ? req.body.posts.filter((p: unknown): p is string => typeof p === 'string' && p.trim().length >= 10).slice(0, 20)
    : [];
  const profile = req.body?.profile as TutorProfile | undefined;
  const sourceName =
    typeof req.body?.sourceName === 'string' && req.body.sourceName.trim()
      ? req.body.sourceName.trim().slice(0, 120)
      : 'Imported Posts';

  if (posts.length === 0) {
    res.status(400).json({ error: 'Please provide at least one tuition post (10+ characters) to analyze.' });
    return;
  }
  if (!profile || typeof profile !== 'object') {
    res.status(400).json({ error: 'Tutor matching profile is required.' });
    return;
  }

  try {
    const analyzed = await analyzeTuitionPosts(posts, profile, sourceName);
    res.json({ results: analyzed });
  } catch (err) {
    console.error('AI analyze error:', err);
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/ai/train', async (req, res) => {
  const instruction =
    typeof req.body?.instruction === 'string' ? req.body.instruction.trim().slice(0, 2000) : '';
  const profile = req.body?.profile as TutorProfile | undefined;
  const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
  const history = rawHistory
    .filter(
      (item: unknown): item is { role: 'user' | 'assistant'; content: string } =>
        Boolean(item) &&
        typeof item === 'object' &&
        ((item as { role?: unknown }).role === 'user' ||
          (item as { role?: unknown }).role === 'assistant') &&
        typeof (item as { content?: unknown }).content === 'string',
    )
    .slice(-10)
    .map((m: { role: 'user' | 'assistant'; content: string }) => ({
      role: m.role,
      content: m.content.trim().slice(0, 1000),
    }));

  if (!instruction) {
    res.status(400).json({ error: 'Please enter a training instruction describing what you want matched or skipped.' });
    return;
  }
  if (!profile || typeof profile !== 'object') {
    res.status(400).json({ error: 'Current tutor matching profile is required.' });
    return;
  }

  try {
    const result = await trainMatchingProfile(instruction, profile, history);
    res.json(result);
  } catch (err) {
    console.error('AI train error:', err);
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`TutorScout server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
