import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Loader2, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import type { FacebookAuthStatus } from '../types';
import { isTrustedOAuthOrigin } from '../utils/oauthOrigin';
import { PWAInstallButton } from './PWAInstallButton';

interface PermissionsViewProps {
  fbStatus: FacebookAuthStatus;
  onRefreshStatus: () => Promise<void>;
  onSyncedPagePosts: (payload: { sourceId: string; sourceName: string; posts: string[] }) => Promise<void>;
  onOpenManualImport: () => void;
}

export function PermissionsView({
  fbStatus,
  onRefreshStatus,
  onSyncedPagePosts,
  onOpenManualImport,
}: PermissionsViewProps) {
  const [connecting, setConnecting] = useState(false);
  const [syncingPageId, setSyncingPageId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedCallback, setCopiedCallback] = useState(false);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const callbackUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : '/auth/callback';

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(null);
        setNotice('Facebook account connected. Select a Page below to sync recent posts.');
        void onRefreshStatus();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(event.data.error || 'Facebook authentication failed.');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [onRefreshStatus]);

  const handleConnectFacebook = async () => {
    setError(null);
    setNotice(null);
    setConnecting(true);
    try {
      const response = await fetch('/api/auth/facebook/url', { credentials: 'include' });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        setConnecting(false);
        setError(data.error || 'Could not start Facebook connection.');
        return;
      }

      const popup = window.open(data.url, 'oauth_popup', 'width=600,height=700');
      if (!popup) {
        setConnecting(false);
        setError('Popups were blocked by your browser. Allow popups for this site and try again.');
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        await onRefreshStatus();
      }, 500);
    } catch {
      setConnecting(false);
      setError('Unable to reach the authentication service.');
    }
  };

  const handleDisconnect = async () => {
    setError(null);
    setNotice(null);
    try {
      await fetch('/api/auth/facebook/logout', {
        method: 'POST',
        credentials: 'include',
      });
      await onRefreshStatus();
      setNotice('Disconnected from Facebook.');
    } catch {
      setError('Could not disconnect right now.');
    }
  };

  const handleSyncPage = async (pageId: string, pageName: string) => {
    setSyncingPageId(pageId);
    setError(null);
    setNotice(null);
    try {
      const resp = await fetch('/api/facebook/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ pageId }),
      });
      const data = (await resp.json()) as { posts?: string[]; error?: string };
      if (!resp.ok || !data.posts) {
        setError(data.error || 'Could not sync posts from this Page.');
        return;
      }
      if (data.posts.length === 0) {
        setNotice(`No recent text posts found on ${pageName}.`);
        return;
      }
      await onSyncedPagePosts({
        sourceId: `fb-page-${pageId}`,
        sourceName: pageName,
        posts: data.posts,
      });
      setNotice(`Synced and analyzed ${data.posts.length} recent posts from ${pageName}.`);
    } catch {
      setError('Failed to reach Meta Graph API.');
    } finally {
      setSyncingPageId(null);
    }
  };

  const handleCopyCallback = async () => {
    try {
      await navigator.clipboard.writeText(callbackUrl);
      setCopiedCallback(true);
      window.setTimeout(() => setCopiedCallback(false), 2000);
    } catch {
      // Ignore if clipboard blocked
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Facebook OAuth card */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
              <ShieldCheck className="h-4 w-4 text-teal-700" />
              <span className={fbStatus.connected ? 'text-teal-700 font-medium' : 'text-slate-600'}>
                {fbStatus.connected ? 'Connected' : 'Not connected'}
              </span>
              <span aria-hidden="true">·</span>
              <span>Meta Graph API v21.0</span>
            </div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Facebook account &amp; Pages
            </h2>
            <p className="mt-1 text-sm text-slate-600 max-w-xl">
              Grant read-only permission via official Meta OAuth to read recent posts from Facebook Pages you manage. Your credentials stay strictly on the server.
            </p>
          </div>

          <div className="shrink-0">
            {fbStatus.connected ? (
              <button
                type="button"
                onClick={handleDisconnect}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Disconnect</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConnectFacebook}
                disabled={connecting}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap"
              >
                {connecting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{connecting ? 'Connecting...' : 'Connect Facebook'}</span>
              </button>
            )}
          </div>
        </div>

        {error && (
          <div role="alert" className="px-4 py-3 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
            {error}
          </div>
        )}
        {notice && (
          <div role="status" className="px-4 py-3 text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-lg">
            {notice}
          </div>
        )}

        {fbStatus.connected && (
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <p className="text-xs text-slate-500">
              Signed in as <strong className="text-slate-900">{fbStatus.userName || 'Facebook User'}</strong>
            </p>
            {fbStatus.pages && fbStatus.pages.length > 0 ? (
              <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {fbStatus.pages.map((page) => (
                  <li key={page.id} className="flex items-center justify-between gap-4 px-4 py-3 bg-slate-50/40">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{page.name}</p>
                      <p className="text-xs text-slate-500">
                        {page.category || 'Facebook Page'} · ID <span className="font-mono">{page.id}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={syncingPageId === page.id}
                      onClick={() => handleSyncPage(page.id, page.name)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap"
                    >
                      {syncingPageId === page.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      <span>Sync posts</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-600">
                No managed Pages were returned by Meta. Make sure your account grants <span className="font-mono">pages_show_list</span> and <span className="font-mono">pages_read_engagement</span>.
              </p>
            )}
          </div>
        )}

        {/* Scopes & Redirect URI setup */}
        <div className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          <div>
            <h3 className="font-semibold text-slate-900 mb-2">Requested read-only permissions</h3>
            <ul className="space-y-1.5 text-slate-600">
              <li><span className="font-mono text-slate-800">public_profile</span> — Identify your connected account</li>
              <li><span className="font-mono text-slate-800">pages_show_list</span> — List Pages you manage</li>
              <li><span className="font-mono text-slate-800">pages_read_engagement</span> — Read recent tuition posts</li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-slate-900 mb-2">OAuth callback URL (for Meta App settings)</h3>
            <div className="flex items-center gap-2">
              <code className="flex-1 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md font-mono text-[11px] text-slate-700 truncate">
                {callbackUrl}
              </code>
              <button
                type="button"
                onClick={handleCopyCallback}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 rounded-md text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                {copiedCallback ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedCallback ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            {!fbStatus.configured && (
              <p className="mt-2 text-slate-500">
                To enable direct Meta OAuth login, add <span className="font-mono text-slate-700">FACEBOOK_CLIENT_ID</span> and <span className="font-mono text-slate-700">FACEBOOK_CLIENT_SECRET</span> in <strong>Settings &gt; Secrets</strong>.
              </p>
            )}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
          <strong className="text-slate-900">About Facebook Groups:</strong>{' '}
          {fbStatus.groupsNote ||
            'Meta deprecated third-party access to Group feeds in 2024. You can still save any Group link in Sources and quickly copy-paste or upload recent posts into Analyze Posts.'}
        </div>
      </section>

      {/* Other apps & channels */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Other apps &amp; instant import channels
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Analyze posts from anywhere without granting broad third-party account passwords.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenManualImport}
            className="px-3.5 py-1.5 text-xs font-medium text-teal-700 border border-teal-200 bg-teal-50 rounded-lg hover:bg-teal-100 whitespace-nowrap"
          >
            Import posts now
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
          <div className="border-t border-slate-200 pt-3">
            <h3 className="text-sm font-semibold text-slate-900">Facebook Groups</h3>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Copy multiple recent posts from any group you belong to and paste them in one batch. Separate with blank lines or <span className="font-mono">---</span>.
            </p>
          </div>
          <div className="border-t border-slate-200 pt-3">
            <h3 className="text-sm font-semibold text-slate-900">WhatsApp &amp; Telegram</h3>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Forward tutor-group messages or upload an exported <span className="font-mono">.txt</span> / <span className="font-mono">.json</span> chat log to score every post against your profile.
            </p>
          </div>
          <div className="border-t border-slate-200 pt-3">
            <h3 className="text-sm font-semibold text-slate-900">Public RSS &amp; Web Boards</h3>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Add any public tutoring job board or RSS feed URL under Sources and click <strong>Fetch feed</strong> to pull and score new items directly.
            </p>
          </div>
        </div>
      </section>

      <PWAInstallButton variant="card" />
    </div>
  );
}
