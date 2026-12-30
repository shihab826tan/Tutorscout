import { useEffect, useState, type ChangeEvent } from 'react';
import { FileUp, Loader2, X } from 'lucide-react';
import type { TuitionSource } from '../types';
import { splitRawPosts } from '../utils/matcher';
import { SAMPLE_RAW_POSTS_BATCH } from '../data/seedData';

interface AnalyzeModalProps {
  open: boolean;
  sources: TuitionSource[];
  initialSourceId: string | null;
  initialText?: string | null;
  onConsumeInitialText?: () => void;
  analyzing: boolean;
  error: string | null;
  onClose: () => void;
  onAnalyze: (payload: { sourceId: string; sourceName: string; posts: string[] }) => Promise<void>;
}

export function AnalyzeModal({
  open,
  sources,
  initialSourceId,
  initialText,
  onConsumeInitialText,
  analyzing,
  error,
  onClose,
  onAnalyze,
}: AnalyzeModalProps) {
  const [selectedSourceId, setSelectedSourceId] = useState<string>(
    initialSourceId || sources[0]?.id || 'custom',
  );
  const [customSourceName, setCustomSourceName] = useState('');
  const [rawBatch, setRawBatch] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedSourceId(initialSourceId || sources[0]?.id || 'custom');
      setLocalError(null);
      if (initialText && initialText.trim()) {
        setRawBatch(initialText.trim());
        onConsumeInitialText?.();
      }
    }
  }, [open, initialSourceId, initialText, onConsumeInitialText, sources]);

  if (!open) return null;

  const effectiveSourceId =
    initialSourceId && selectedSourceId !== 'custom' && sources.some((s) => s.id === selectedSourceId)
      ? selectedSourceId
      : selectedSourceId;

  const parsedPosts = splitRawPosts(rawBatch);

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLocalError(null);
    try {
      const text = await file.text();
      if (file.name.toLowerCase().endsWith('.json')) {
        const data = JSON.parse(text) as unknown;
        if (Array.isArray(data)) {
          const lines = data
            .map((item) => {
              if (typeof item === 'string') return item;
              if (item && typeof item === 'object') {
                const rec = item as Record<string, unknown>;
                return String(rec.text || rec.message || rec.post || rec.body || '');
              }
              return '';
            })
            .filter(Boolean);
          setRawBatch(lines.join('\n---\n'));
        } else {
          setLocalError('JSON file should contain an array of post strings or objects with a text/message field.');
        }
      } else {
        setRawBatch(text);
      }
    } catch {
      setLocalError('Could not read the uploaded file. Please try a .txt, .csv, or valid .json file.');
    }
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (parsedPosts.length === 0) {
      setLocalError('Paste at least one recent tuition post (15+ characters) before running analysis.');
      return;
    }

    const matchedSource = sources.find((s) => s.id === effectiveSourceId);
    const sourceName =
      effectiveSourceId === 'custom'
        ? customSourceName.trim() || 'Pasted Social Posts'
        : matchedSource?.name || 'Imported Posts';

    await onAnalyze({
      sourceId: matchedSource?.id || 'manual-batch',
      sourceName,
      posts: parsedPosts.slice(0, 20),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close analyze modal"
        className="fixed inset-0 bg-slate-900/40"
        onClick={() => !analyzing && onClose()}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="analyze-modal-title"
        className="relative z-10 w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="analyze-modal-title" className="font-display text-lg font-semibold text-slate-900">
              Analyze recent posts
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Paste posts copied from a Facebook group, page, WhatsApp, or Telegram channel. Separate multiple posts with <span className="font-mono">---</span> or blank lines.
            </p>
          </div>
          <button
            type="button"
            onClick={() => !analyzing && onClose()}
            aria-label="Close modal"
            className="p-2 -mr-2 text-slate-500 hover:text-slate-900 rounded-md"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="analyze-source" className="block text-xs font-medium text-slate-700 mb-1.5">
                Source channel
              </label>
              <select
                id="analyze-source"
                value={effectiveSourceId}
                onChange={(e) => setSelectedSourceId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {sources.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.name}
                  </option>
                ))}
                <option value="custom">Other / One-off paste</option>
              </select>
            </div>

            {effectiveSourceId === 'custom' && (
              <div>
                <label htmlFor="custom-source-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Channel label
                </label>
                <input
                  id="custom-source-name"
                  type="text"
                  value={customSourceName}
                  onChange={(e) => setCustomSourceName(e.target.value)}
                  placeholder="e.g. Mirpur Tutor Group"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            )}
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label htmlFor="raw-posts-input" className="text-xs font-medium text-slate-700">
                Recent posts ({parsedPosts.length} detected)
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setRawBatch(SAMPLE_RAW_POSTS_BATCH);
                    setLocalError(null);
                  }}
                  className="text-xs font-medium text-teal-700 hover:text-teal-900"
                >
                  Load 3 sample posts
                </button>
                <label className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer">
                  <FileUp className="h-3.5 w-3.5" />
                  <span>Upload .txt / .json</span>
                  <input
                    type="file"
                    accept=".txt,.csv,.json,text/plain,application/json"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>
            <textarea
              id="raw-posts-input"
              rows={9}
              value={rawBatch}
              onChange={(e) => {
                setRawBatch(e.target.value);
                setLocalError(null);
              }}
              placeholder={'Paste tuition posts here...\n\nExample:\nUrgent Physics & Math tutor needed in Dhanmondi 27 for O-Level student. 3 days/week, 12,000 BDT.\n---\nNeed A-Level Chemistry tutor in Banani...'}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 resize-y"
            />
          </div>

          {(localError || error) && (
            <div
              role="alert"
              className="px-3.5 py-2.5 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg"
            >
              {localError || error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={analyzing}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={analyzing}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors"
            >
              {analyzing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {analyzing
                  ? 'Analyzing with AI...'
                  : parsedPosts.length > 0
                    ? `Analyze ${parsedPosts.length} post${parsedPosts.length === 1 ? '' : 's'}`
                    : 'Run AI analysis'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
