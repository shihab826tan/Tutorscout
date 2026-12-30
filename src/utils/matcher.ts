import type {
  JobStatus,
  MatchVerdict,
  SourcePlatform,
  TuitionMatch,
  TutorProfile,
} from '../types';

export function isSafeHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeUrlInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z]+:/i.test(trimmed)) return trimmed; // Preserve non-http schemes so validation rejects them
  return `https://${trimmed}`;
}

export function validateSourceUrl(raw: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, normalized: '', error: 'Please enter a Facebook group, page, or feed URL.' };
  }
  const normalized = normalizeUrlInput(trimmed);
  if (!isSafeHttpUrl(normalized)) {
    return { valid: false, normalized: '', error: 'Please enter a valid http:// or https:// web link.' };
  }
  try {
    const parsed = new URL(normalized);
    if (!parsed.hostname.includes('.')) {
      return { valid: false, normalized: '', error: 'URL must include a valid domain name (for example, facebook.com).' };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, normalized: '', error: 'Could not parse this URL. Please check the link.' };
  }
}

export function detectSourcePlatform(rawUrl: string): SourcePlatform {
  const lower = rawUrl.toLowerCase();
  if (lower.includes('facebook.com/groups') || lower.includes('fb.com/groups') || lower.includes('m.facebook.com/groups')) {
    return 'facebook_group';
  }
  if (lower.includes('facebook.com') || lower.includes('fb.com') || lower.includes('fb.watch')) {
    return 'facebook_page';
  }
  if (lower.includes('chat.whatsapp.com') || lower.includes('whatsapp.com')) {
    return 'whatsapp';
  }
  if (lower.includes('t.me/') || lower.includes('telegram.me/')) {
    return 'telegram';
  }
  return 'web_feed';
}

export function getPlatformLabel(platform: SourcePlatform): string {
  switch (platform) {
    case 'facebook_group':
      return 'Facebook Group';
    case 'facebook_page':
      return 'Facebook Page';
    case 'whatsapp':
      return 'WhatsApp';
    case 'telegram':
      return 'Telegram';
    case 'web_feed':
      return 'Web / RSS Feed';
  }
}

export function extractSourceNameFromUrl(rawUrl: string): string {
  try {
    const parsed = new URL(normalizeUrlInput(rawUrl));
    const segments = parsed.pathname.split('/').filter(Boolean);
    const candidate =
      segments[0] === 'groups' && segments[1]
        ? segments[1]
        : segments[segments.length - 1] || parsed.hostname;
    const cleaned = decodeURIComponent(candidate)
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase())
      .trim();
    if (/^\d+$/.test(cleaned)) {
      return `Facebook Group ${cleaned.slice(-4)}`;
    }
    return cleaned || parsed.hostname;
  } catch {
    return 'Untitled Source';
  }
}

export function splitRawPosts(rawBatch: string): string[] {
  const trimmed = rawBatch.trim();
  if (!trimmed) return [];

  // Split by explicit separator lines (---, ===, ***) first
  if (/\n\s*(?:-{3,}|={3,}|\*{3,})\s*\n/.test(trimmed)) {
    return trimmed
      .split(/\n\s*(?:-{3,}|={3,}|\*{3,})\s*\n/)
      .map((chunk) => chunk.trim())
      .filter((chunk) => chunk.length >= 15);
  }

  // Otherwise split by blank lines when there are multiple substantial blocks
  const byBlankLines = trimmed
    .split(/\n\s*\n+/)
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.length >= 20);

  if (byBlankLines.length > 1) {
    return byBlankLines;
  }

  return [trimmed];
}

export function deriveVerdict(score: number): MatchVerdict {
  if (score >= 82) return 'strong';
  if (score >= 64) return 'good';
  if (score >= 42) return 'partial';
  return 'skip';
}

export function getVerdictLabel(verdict: MatchVerdict): string {
  switch (verdict) {
    case 'strong':
      return 'Strong match';
    case 'good':
      return 'Good match';
    case 'partial':
      return 'Partial match';
    case 'skip':
      return 'Low match';
  }
}

export function getStatusLabel(status: JobStatus): string {
  switch (status) {
    case 'new':
      return 'New';
    case 'saved':
      return 'Saved';
    case 'applied':
      return 'Applied';
    case 'dismissed':
      return 'Dismissed';
  }
}

export function computeProfileCompleteness(profile: TutorProfile): number {
  let filled = 0;
  const total = 7;
  if (profile.preferredLocations.length > 0) filled += 1;
  if (profile.subjects.length > 0) filled += 1;
  if (profile.classLevels.length > 0) filled += 1;
  if (profile.minSalary > 0) filled += 1;
  if (profile.teachingModes.length > 0) filled += 1;
  if (profile.customInstructions.trim().length > 10 || profile.rules.length > 0) filled += 1;
  if (profile.dealbreakers.length > 0 || profile.examples.length > 0) filled += 1;
  return Math.round((filled / total) * 100);
}

export function parseCsvList(input: string): string[] {
  return Array.from(
    new Set(
      input
        .split(/[,;\n]+/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  );
}

export function filterAndSortJobs(
  jobs: TuitionMatch[],
  options: {
    query: string;
    filter: 'all' | 'strong' | 'good' | 'saved' | 'applied' | 'dismissed';
    sourceId: string;
    sortBy: 'score' | 'recent' | 'salary';
  },
): TuitionMatch[] {
  const q = options.query.trim().toLowerCase();

  const filtered = jobs.filter((job) => {
    if (options.filter === 'dismissed') {
      if (job.status !== 'dismissed') return false;
    } else if (job.status === 'dismissed') {
      return false;
    }

    if (options.filter === 'strong' && job.verdict !== 'strong') return false;
    if (options.filter === 'good' && job.verdict !== 'strong' && job.verdict !== 'good') return false;
    if (options.filter === 'saved' && job.status !== 'saved') return false;
    if (options.filter === 'applied' && job.status !== 'applied') return false;

    if (options.sourceId !== 'all' && job.sourceId !== options.sourceId) return false;

    if (q) {
      const haystack = [
        job.title,
        job.location,
        job.subjects.join(' '),
        job.classLevel,
        job.medium,
        job.sourceName,
        job.rawText,
        job.salaryText,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });

  return filtered.slice().sort((a, b) => {
    if (options.sortBy === 'salary') {
      return (b.salaryAmount ?? 0) - (a.salaryAmount ?? 0);
    }
    if (options.sortBy === 'recent') {
      return new Date(b.analyzedAt).getTime() - new Date(a.analyzedAt).getTime();
    }
    return b.matchScore - a.matchScore;
  });
}

export function formatRelativeTime(isoString: string | null): string {
  if (!isoString) return 'Never synced';
  const ts = new Date(isoString).getTime();
  if (Number.isNaN(ts)) return isoString;
  const diffMinutes = Math.floor((Date.now() - ts) / 60000);
  if (diffMinutes < 1) return 'Just now';
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatSalary(amount: number | null, currency: string, fallbackText: string): string {
  if (amount !== null && Number.isFinite(amount) && amount > 0) {
    return `${currency} ${amount.toLocaleString('en-US')}`;
  }
  return fallbackText || 'Negotiable';
}
