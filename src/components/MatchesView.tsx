import { useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  RotateCcw,
  Search,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import type { JobStatus, TuitionMatch, TuitionSource } from '../types';
import {
  filterAndSortJobs,
  formatSalary,
  getStatusLabel,
  getVerdictLabel,
  isSafeHttpUrl,
} from '../utils/matcher';

interface MatchesViewProps {
  matches: TuitionMatch[];
  sources: TuitionSource[];
  selectedJobId: string | null;
  mobileDetailOpen: boolean;
  onSelectJob: (id: string | null) => void;
  onCloseMobileDetail: () => void;
  onUpdateStatus: (id: string, status: JobStatus) => void;
  onDeleteJob: (id: string) => void;
  onGiveFeedback: (job: TuitionMatch, feedback: 'liked' | 'disliked') => void;
  onOpenAnalyze: () => void;
  onClearSamples: () => void;
}

type FilterKey = 'all' | 'strong' | 'good' | 'saved' | 'applied' | 'dismissed';

const VERDICT_TEXT_CLASS: Record<TuitionMatch['verdict'], string> = {
  strong: 'text-teal-700',
  good: 'text-emerald-700',
  partial: 'text-amber-700',
  skip: 'text-slate-500',
};

const SCORE_TEXT_CLASS: Record<TuitionMatch['verdict'], string> = {
  strong: 'text-teal-800',
  good: 'text-emerald-800',
  partial: 'text-amber-800',
  skip: 'text-slate-500',
};

export function MatchesView({
  matches,
  sources,
  selectedJobId,
  mobileDetailOpen,
  onSelectJob,
  onCloseMobileDetail,
  onUpdateStatus,
  onDeleteJob,
  onGiveFeedback,
  onOpenAnalyze,
  onClearSamples,
}: MatchesViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'score' | 'recent' | 'salary'>('score');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showRawPost, setShowRawPost] = useState(false);

  const visibleJobs = filterAndSortJobs(matches, {
    query,
    filter,
    sourceId: sourceFilter,
    sortBy,
  });

  const activeJobs = matches.filter((m) => m.status !== 'dismissed');
  const strongCount = activeJobs.filter((m) => m.verdict === 'strong').length;
  const savedCount = matches.filter((m) => m.status === 'saved').length;
  const appliedCount = matches.filter((m) => m.status === 'applied').length;
  const hasSamples = matches.some((m) => m.isSample);

  const selectedJob =
    visibleJobs.find((j) => j.id === selectedJobId) ??
    matches.find((j) => j.id === selectedJobId) ??
    null;

  const handleCopyReply = async (job: TuitionMatch) => {
    try {
      await navigator.clipboard.writeText(job.recommendedReply);
      setCopiedId(job.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === job.id ? null : prev)), 2000);
    } catch {
      // Fallback silently if clipboard unavailable in sandbox
    }
  };

  const renderDetailPanel = (job: TuitionMatch, isMobileDrawer: boolean) => {
    const safeUrl = isSafeHttpUrl(job.sourceUrl) ? job.sourceUrl : null;
    return (
      <div className="flex h-full flex-col bg-white">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
              <span className={`font-medium ${VERDICT_TEXT_CLASS[job.verdict]}`}>
                {getVerdictLabel(job.verdict)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-700 font-medium">
                {job.matchScore}% fit
              </span>
              <span aria-hidden="true">·</span>
              <span>{getStatusLabel(job.status)}</span>
            </div>
            <h2 className="font-display text-lg font-semibold text-slate-900 leading-snug">
              {job.title}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {job.sourceName}
              <span aria-hidden="true"> · </span>
              {job.postedAt}
              {job.isSample && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span>Sample post</span>
                </>
              )}
            </p>
          </div>
          {isMobileDrawer && (
            <button
              type="button"
              onClick={onCloseMobileDetail}
              aria-label="Close job details"
              className="p-2 -mr-2 text-slate-500 hover:text-slate-900 rounded-md"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Action bar */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onUpdateStatus(job.id, job.status === 'saved' ? 'new' : 'saved')
              }
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                job.status === 'saved'
                  ? 'bg-teal-700 border-teal-700 text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span>{job.status === 'saved' ? 'Saved' : 'Save'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateStatus(job.id, job.status === 'applied' ? 'saved' : 'applied')
              }
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                job.status === 'applied'
                  ? 'bg-emerald-700 border-emerald-700 text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Check className="h-3.5 w-3.5" />
              <span>{job.status === 'applied' ? 'Applied' : 'Mark Applied'}</span>
            </button>
            {job.status === 'dismissed' ? (
              <button
                type="button"
                onClick={() => onUpdateStatus(job.id, 'new')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Restore</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onUpdateStatus(job.id, 'dismissed')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                <X className="h-3.5 w-3.5" />
                <span>Dismiss</span>
              </button>
            )}
            {safeUrl && (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap shrink-0"
              >
                <span>Open source</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          {/* Structured key facts */}
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-y border-slate-100 py-5 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Location</dt>
              <dd className="mt-0.5 font-medium text-slate-900">{job.location}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Salary</dt>
              <dd className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
                {formatSalary(job.salaryAmount, job.currency, job.salaryText)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Subjects</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {job.subjects.length > 0 ? job.subjects.join(', ') : 'Unspecified'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Class &amp; Curriculum</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {job.classLevel} · {job.medium}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Schedule</dt>
              <dd className="mt-0.5 text-slate-800">
                {job.daysPerWeek}
                {job.schedule && job.schedule !== job.daysPerWeek ? ` · ${job.schedule}` : ''}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Mode &amp; Contact</dt>
              <dd className="mt-0.5 text-slate-800 capitalize">
                {job.mode.replace('_', ' ')} · {job.contactInfo}
              </dd>
            </div>
          </dl>

          {/* Match reasoning */}
          {job.matchedReasons.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-2">
                Why this matches your criteria
              </h3>
              <ul className="space-y-1.5 text-sm text-slate-700">
                {job.matchedReasons.map((reason, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" aria-hidden="true" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {job.concerns.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-2">
                Things to check
              </h3>
              <ul className="space-y-1.5 text-sm text-slate-700">
                {job.concerns.map((concern, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600" aria-hidden="true" />
                    <span>{concern}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Recommended reply */}
          {job.recommendedReply && (
            <div className="pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between gap-2 mb-2">
                <h3 className="text-sm font-semibold text-slate-900">Draft reply</h3>
                <button
                  type="button"
                  onClick={() => handleCopyReply(job)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap"
                >
                  {copiedId === job.id ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy reply</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-sm leading-relaxed text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                {job.recommendedReply}
              </p>
            </div>
          )}

          {/* Train AI feedback */}
          <div className="pt-2 border-t border-slate-100">
            <p className="text-xs text-slate-500 mb-2">
              Teach the AI from this post (adds an example to AI Trainer)
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onGiveFeedback(job, 'liked')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  job.userFeedback === 'liked'
                    ? 'bg-teal-50 border-teal-300 text-teal-800'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <ThumbsUp className="h-3.5 w-3.5" />
                <span>Good fit for me</span>
              </button>
              <button
                type="button"
                onClick={() => onGiveFeedback(job, 'disliked')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  job.userFeedback === 'disliked'
                    ? 'bg-rose-50 border-rose-300 text-rose-800'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <ThumbsDown className="h-3.5 w-3.5" />
                <span>Skip similar posts</span>
              </button>
              <button
                type="button"
                onClick={() => onDeleteJob(job.id)}
                aria-label={`Delete '${job.title}'`}
                className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-500 hover:text-rose-700 transition-colors whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            </div>
          </div>

          {/* Original post */}
          <div className="pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowRawPost((prev) => !prev)}
              aria-expanded={showRawPost}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              {showRawPost ? 'Hide original post' : 'View original post text'}
            </button>
            {showRawPost && (
              <p className="mt-2 text-xs leading-relaxed text-slate-600 whitespace-pre-wrap bg-slate-50 border border-slate-200 rounded-lg p-3">
                {job.rawText}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Compact metrics strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 border border-slate-200 rounded-xl bg-white overflow-hidden">
        <div className="px-5 py-4 border-r border-b sm:border-b-0 border-slate-200">
          <p className="text-xs text-slate-500">Strong matches</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-teal-700 tabular-nums">
            {strongCount}
          </p>
        </div>
        <div className="px-5 py-4 border-b sm:border-b-0 sm:border-r border-slate-200">
          <p className="text-xs text-slate-500">Active posts</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {activeJobs.length}
          </p>
        </div>
        <div className="px-5 py-4 border-r border-slate-200">
          <p className="text-xs text-slate-500">Saved</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {savedCount}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs text-slate-500">Applied</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {appliedCount}
          </p>
        </div>
      </div>

      {/* Filters & search bar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div
          className="grid grid-cols-6 sm:flex sm:items-center gap-1 p-1 bg-slate-100 rounded-lg"
          role="tablist"
          aria-label="Filter tuition matches"
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'strong', label: 'Strong' },
              { id: 'good', label: 'Good+' },
              { id: 'saved', label: 'Saved' },
              { id: 'applied', label: 'Applied' },
              { id: 'dismissed', label: 'Hidden' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-1.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="relative w-full sm:w-56">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="match-search" className="sr-only">
              Search matched tuition jobs
            </label>
            <input
              id="match-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search area, subject..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
            <label htmlFor="source-filter" className="sr-only">
              Filter by source
            </label>
            <select
              id="source-filter"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="w-full sm:w-auto py-2 pl-3 pr-7 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="all">All sources</option>
              {sources.map((src) => (
                <option key={src.id} value={src.id}>
                  {src.name}
                </option>
              ))}
            </select>

            <label htmlFor="sort-matches" className="sr-only">
              Sort tuition jobs
            </label>
            <select
              id="sort-matches"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'score' | 'recent' | 'salary')}
              className="w-full sm:w-auto py-2 pl-3 pr-7 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="score">Best match</option>
              <option value="salary">Highest pay</option>
              <option value="recent">Most recent</option>
            </select>
          </div>
        </div>
      </div>

      {hasSamples && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-100/80 border border-slate-200 rounded-lg text-xs text-slate-600">
          <span>
            Showing sample tuition posts so you can explore the matcher immediately. Analyze your own posts anytime.
          </span>
          <button
            type="button"
            onClick={onClearSamples}
            className="font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap"
          >
            Clear sample posts
          </button>
        </div>
      )}

      {/* Main split workspace */}
      {visibleJobs.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl px-6 py-14 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900">
            No matching tuition posts found
          </h3>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            {matches.length === 0
              ? 'Paste recent posts from a Facebook group, page, WhatsApp chat, or Telegram channel and let the AI find your best matches.'
              : 'Try clearing your search or switching filters to inspect other analyzed posts.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {query || filter !== 'all' || sourceFilter !== 'all' ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setFilter('all');
                  setSourceFilter('all');
                }}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Reset filters
              </button>
            ) : null}
            <button
              type="button"
              onClick={onOpenAnalyze}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
            >
              Analyze posts
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Job feed list */}
          <div className="xl:col-span-6 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
            {visibleJobs.map((job) => {
              const isSelected = selectedJob?.id === job.id;
              return (
                <button
                  key={job.id}
                  type="button"
                  onClick={() => {
                    onSelectJob(job.id);
                    setShowRawPost(false);
                  }}
                  aria-pressed={isSelected}
                  className={`w-full text-left px-5 py-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600 ${
                    isSelected ? 'bg-teal-50/60' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500 truncate">
                        <span className={`font-medium ${VERDICT_TEXT_CLASS[job.verdict]}`}>
                          {getVerdictLabel(job.verdict)}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{job.sourceName}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{job.postedAt}</span>
                      </p>
                      <h3 className="mt-1 font-display text-[15px] font-semibold text-slate-900 truncate">
                        {job.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600 truncate">
                        {job.location}
                        <span aria-hidden="true"> · </span>
                        {job.classLevel}
                        <span aria-hidden="true"> · </span>
                        {job.daysPerWeek}
                      </p>
                      <p className="mt-2 text-xs text-slate-500">
                        <span className="font-mono font-medium text-slate-900 tabular-nums">
                          {formatSalary(job.salaryAmount, job.currency, job.salaryText)}
                        </span>
                        {job.status !== 'new' && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="text-teal-700 font-medium">
                              {getStatusLabel(job.status)}
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span
                        className={`font-mono text-lg font-semibold tabular-nums ${SCORE_TEXT_CLASS[job.verdict]}`}
                      >
                        {job.matchScore}%
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Desktop sticky detail inspector */}
          <div className="hidden xl:block xl:col-span-6 xl:sticky xl:top-24 border border-slate-200 rounded-xl overflow-hidden max-h-[calc(100vh-7.5rem)]">
            {selectedJob ? (
              renderDetailPanel(selectedJob, false)
            ) : (
              <div className="bg-white px-6 py-16 text-center text-sm text-slate-500">
                Select a tuition post on the left to inspect match details and draft a reply.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile / tablet modal detail drawer */}
      {selectedJob && mobileDetailOpen && (
        <div className="fixed inset-0 z-50 xl:hidden flex justify-end">
          <button
            type="button"
            aria-label="Close detail backdrop"
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobileDetail}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={selectedJob.title}
            className="relative z-10 w-full max-w-lg h-full shadow-2xl overflow-hidden"
          >
            {renderDetailPanel(selectedJob, true)}
          </div>
        </div>
      )}
    </div>
  );
}
