import { useState } from 'react';
import {
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { TuitionSource } from '../types';
import {
  detectSourcePlatform,
  extractSourceNameFromUrl,
  formatRelativeTime,
  getPlatformLabel,
  isSafeHttpUrl,
  validateSourceUrl,
} from '../utils/matcher';

interface SourcesViewProps {
  sources: TuitionSource[];
  fbConnected: boolean;
  onAddSource: (source: Omit<TuitionSource, 'id' | 'lastSyncedAt' | 'postCount'>) => void;
  onDeleteSource: (id: string) => void;
  onOpenImport: (sourceId: string) => void;
  onFetchedPosts: (payload: { sourceId: string; sourceName: string; posts: string[] }) => Promise<void>;
  onGoToPermissions: () => void;
}

export function SourcesView({
  sources,
  fbConnected,
  onAddSource,
  onDeleteSource,
  onOpenImport,
  onFetchedPosts,
  onGoToPermissions,
}: SourcesViewProps) {
  const [urlInput, setUrlInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [fetchingId, setFetchingId] = useState<string | null>(null);
  const [fetchFeedback, setFetchFeedback] = useState<{
    id: string;
    kind: 'info' | 'error';
    message: string;
  } | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const check = validateSourceUrl(urlInput);
    if (!check.valid) {
      setFormError(check.error || 'Please enter a valid URL.');
      return;
    }

    const platform = detectSourcePlatform(check.normalized);
    const accessMode =
      platform === 'facebook_page'
        ? 'oauth_graph'
        : platform === 'web_feed'
          ? 'public_feed'
          : 'manual_import';

    onAddSource({
      name: nameInput.trim() || extractSourceNameFromUrl(check.normalized),
      url: check.normalized,
      platform,
      accessMode,
      status: accessMode === 'oauth_graph' && fbConnected ? 'connected' : 'ready',
      notes: notesInput.trim(),
    });

    setUrlInput('');
    setNameInput('');
    setNotesInput('');
  };

  const handleTryFetch = async (source: TuitionSource) => {
    setFetchingId(source.id);
    setFetchFeedback(null);
    try {
      const resp = await fetch('/api/sources/fetch-public', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: source.url }),
      });
      const data = (await resp.json()) as {
        posts?: string[];
        error?: string;
        requiresManualOrOAuth?: boolean;
      };

      if (!resp.ok || !data.posts || data.posts.length === 0) {
        setFetchFeedback({
          id: source.id,
          kind: data.requiresManualOrOAuth ? 'info' : 'error',
          message:
            data.error ||
            'No readable posts found at this URL. Use Import Posts to paste recent content.',
        });
        return;
      }

      await onFetchedPosts({
        sourceId: source.id,
        sourceName: source.name,
        posts: data.posts,
      });
      setFetchFeedback({
        id: source.id,
        kind: 'info',
        message: `Fetched and analyzed ${data.posts.length} recent item${data.posts.length === 1 ? '' : 's'}.`,
      });
    } catch {
      setFetchFeedback({
        id: source.id,
        kind: 'error',
        message: 'Network error while checking this link. Try pasting recent posts instead.',
      });
    } finally {
      setFetchingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Add Source Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Add a group, page, or feed link
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Save Facebook groups, Facebook pages, WhatsApp/Telegram channels, or public RSS tuition boards.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToPermissions}
            className="text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap self-start sm:self-auto"
          >
            {fbConnected ? 'Manage Facebook permission' : 'Connect Facebook account'}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5">
            <label htmlFor="source-url" className="block text-xs font-medium text-slate-700 mb-1">
              Group or page link
            </label>
            <input
              id="source-url"
              type="text"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                setFormError(null);
              }}
              placeholder="https://www.facebook.com/groups/..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="source-name" className="block text-xs font-medium text-slate-700 mb-1">
              Display name (optional)
            </label>
            <input
              id="source-name"
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="e.g. Uttara Tutors"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="source-notes" className="block text-xs font-medium text-slate-700 mb-1">
              Note (optional)
            </label>
            <input
              id="source-notes"
              type="text"
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              placeholder="HSC & O-Level"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="md:col-span-2 flex items-end">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Add source</span>
            </button>
          </div>

          {formError && (
            <p role="alert" className="md:col-span-12 text-xs text-rose-700">
              {formError}
            </p>
          )}
        </form>
      </section>

      {/* Saved Sources List */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Saved sources ({sources.length})
          </h2>
          <p className="text-xs text-slate-500">
            Groups use quick paste/upload import; authorized Pages sync via Meta Graph API.
          </p>
        </div>

        {sources.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">No sources added yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Add a Facebook group or page URL above to start organizing and analyzing recent tuition posts.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {sources.map((src) => {
              const safeUrl = isSafeHttpUrl(src.url) ? src.url : null;
              const isFetching = fetchingId === src.id;
              const feedback = fetchFeedback?.id === src.id ? fetchFeedback : null;

              return (
                <div key={src.id} className="px-6 py-4 space-y-2.5">
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-sm font-semibold text-slate-900 truncate">
                          {src.name}
                        </h3>
                        {safeUrl && (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${src.name} in new tab`}
                            className="text-slate-400 hover:text-teal-700 shrink-0"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 truncate">
                        <span>{getPlatformLabel(src.platform)}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">{src.postCount} analyzed</span>
                        <span aria-hidden="true"> · </span>
                        <span>{formatRelativeTime(src.lastSyncedAt)}</span>
                        {src.notes && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span>{src.notes}</span>
                          </>
                        )}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-400 truncate max-w-xl">
                        {src.url}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenImport(src.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>Import posts</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTryFetch(src)}
                        disabled={isFetching}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap"
                      >
                        {isFetching ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5" />
                        )}
                        <span>{src.platform === 'web_feed' ? 'Fetch feed' : 'Check link'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSource(src.id)}
                        aria-label={`Delete '${src.name}'`}
                        className="p-2 text-slate-400 hover:text-rose-700 rounded-lg hover:bg-slate-50 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {feedback && (
                    <div
                      role={feedback.kind === 'error' ? 'alert' : 'status'}
                      className={`px-3.5 py-2 text-xs rounded-lg border ${
                        feedback.kind === 'error'
                          ? 'bg-rose-50 border-rose-200 text-rose-800'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      {feedback.message}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
