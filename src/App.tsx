import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import type {
  AppRouteState,
  FacebookAuthStatus,
  JobStatus,
  TrainerMessage,
  TuitionMatch,
  TuitionSource,
  TutorProfile,
} from './types';
import {
  INITIAL_MATCHES,
  INITIAL_PROFILE,
  INITIAL_SOURCES,
  INITIAL_TRAINER_MESSAGES,
} from './data/seedData';
import { Sidebar } from './components/Sidebar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OfflineBanner } from './components/OfflineBanner';
import { MatchesView } from './components/MatchesView';
import { SourcesView } from './components/SourcesView';
import { TrainerView } from './components/TrainerView';
import { PermissionsView } from './components/PermissionsView';
import { AnalyzeModal } from './components/AnalyzeModal';

const STORAGE_KEYS = {
  sources: 'tutorscout_sources_v1',
  matches: 'tutorscout_matches_v1',
  profile: 'tutorscout_profile_v1',
  messages: 'tutorscout_trainer_messages_v1',
};

function readLocalStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const VIEW_TITLES: Record<AppRouteState['tab'], { title: string; subtitle: string }> = {
  matches: {
    title: 'Tuition matches',
    subtitle: 'Recent posts scored against your trained criteria.',
  },
  sources: {
    title: 'Sources',
    subtitle: 'Facebook groups, pages, and feeds you monitor.',
  },
  trainer: {
    title: 'AI Trainer',
    subtitle: 'Teach TutorScout what to detect, prioritize, and skip.',
  },
  permissions: {
    title: 'Permissions',
    subtitle: 'Connect Facebook Pages and review channel access.',
  },
};

const VALID_TABS: ReadonlyArray<AppRouteState['tab']> = ['matches', 'sources', 'trainer', 'permissions'];

function getInitialTabFromUrl(): AppRouteState['tab'] {
  if (typeof window === 'undefined') return 'matches';
  const param = new URLSearchParams(window.location.search).get('tab');
  if (param && VALID_TABS.includes(param as AppRouteState['tab'])) {
    return param as AppRouteState['tab'];
  }
  return 'matches';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppRouteState['tab']>(getInitialTabFromUrl);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [sources, setSources] = useState<TuitionSource[]>(() =>
    readLocalStorage(STORAGE_KEYS.sources, INITIAL_SOURCES),
  );
  const [matches, setMatches] = useState<TuitionMatch[]>(() =>
    readLocalStorage(STORAGE_KEYS.matches, INITIAL_MATCHES),
  );
  const [profile, setProfile] = useState<TutorProfile>(() =>
    readLocalStorage(STORAGE_KEYS.profile, INITIAL_PROFILE),
  );
  const [trainerMessages, setTrainerMessages] = useState<TrainerMessage[]>(() =>
    readLocalStorage(STORAGE_KEYS.messages, INITIAL_TRAINER_MESSAGES),
  );

  const [selectedJobId, setSelectedJobId] = useState<string | null>(() => {
    const initial = readLocalStorage(STORAGE_KEYS.matches, INITIAL_MATCHES);
    return initial[0]?.id ?? null;
  });
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  const handleSelectTab = useCallback((tab: AppRouteState['tab']) => {
    setActiveTab(tab);
    setMobileDetailOpen(false);
    window.scrollTo({ top: 0 });
  }, []);

  const [analyzeOpen, setAnalyzeOpen] = useState(false);
  const [analyzeSourceId, setAnalyzeSourceId] = useState<string | null>(null);
  const [sharedDraftText, setSharedDraftText] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  const handleConsumeSharedDraft = useCallback(() => {
    setSharedDraftText(null);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const sharedPost = params.get('shared_post')?.trim() || '';
    const sharedTitle = params.get('shared_title')?.trim() || '';
    const sharedUrl = params.get('shared_url')?.trim() || '';
    const combined = [sharedTitle, sharedPost, sharedUrl]
      .filter((part, idx, arr) => part.length > 0 && arr.indexOf(part) === idx)
      .join('\n');

    if (combined) {
      setSharedDraftText(combined.slice(0, 4000));
      setAnalyzeSourceId('custom');
      setAnalyzeError(null);
      setAnalyzeOpen(true);

      params.delete('shared_post');
      params.delete('shared_title');
      params.delete('shared_url');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  const [training, setTraining] = useState(false);
  const [trainerError, setTrainerError] = useState<string | null>(null);

  const [fbStatus, setFbStatus] = useState<FacebookAuthStatus>({
    configured: false,
    connected: false,
  });
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.sources, JSON.stringify(sources));
    } catch {
      // Storage quota full or unavailable
    }
  }, [sources]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.matches, JSON.stringify(matches));
    } catch {
      // Storage quota full or unavailable
    }
  }, [matches]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
    } catch {
      // Storage quota full or unavailable
    }
  }, [profile]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(trainerMessages));
    } catch {
      // Storage quota full or unavailable
    }
  }, [trainerMessages]);

  const refreshFacebookStatus = useCallback(async () => {
    try {
      const resp = await fetch('/api/auth/facebook/status', { credentials: 'include' });
      if (!resp.ok) return;
      const data = (await resp.json()) as FacebookAuthStatus;
      setFbStatus(data);
    } catch {
      // Keep default disconnected status
    }
  }, []);

  useEffect(() => {
    void refreshFacebookStatus();
  }, [refreshFacebookStatus]);

  const handleAnalyzePosts = useCallback(
    async ({ sourceId, sourceName, posts }: { sourceId: string; sourceName: string; posts: string[] }) => {
      setAnalyzing(true);
      setAnalyzeError(null);
      try {
        const resp = await fetch('/api/ai/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ posts, profile, sourceName }),
        });
        const data = (await resp.json()) as {
          results?: Array<Omit<TuitionMatch, 'id' | 'sourceId' | 'sourceName' | 'sourceUrl' | 'postedAt' | 'status' | 'analyzedAt'>>;
          error?: string;
        };
        if (!resp.ok || !data.results) {
          throw new Error(data.error || 'AI analysis failed. Please try again.');
        }

        const matchedSource = sources.find((s) => s.id === sourceId);
        const nowIso = new Date().toISOString();
        const newMatches: TuitionMatch[] = data.results.map((item, idx) => ({
          ...item,
          id: `job-${Date.now()}-${idx}`,
          sourceId,
          sourceName,
          sourceUrl: matchedSource?.url || '',
          postedAt: 'Analyzed just now',
          status: 'new',
          analyzedAt: nowIso,
          isSample: false,
        }));

        setMatches((prev) => [...newMatches, ...prev]);
        setSources((prev) =>
          prev.map((src) =>
            src.id === sourceId
              ? {
                  ...src,
                  lastSyncedAt: nowIso,
                  postCount: src.postCount + newMatches.length,
                  status: 'connected',
                }
              : src,
          ),
        );

        const bestNew = newMatches.slice().sort((a, b) => b.matchScore - a.matchScore)[0];
        if (bestNew) setSelectedJobId(bestNew.id);

        setAnalyzeOpen(false);
        setActiveTab('matches');
        const strongNew = newMatches.filter((m) => m.verdict === 'strong').length;
        showToast(
          `Analyzed ${newMatches.length} post${newMatches.length === 1 ? '' : 's'} — found ${strongNew} strong match${strongNew === 1 ? '' : 'es'}.`,
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Could not analyze posts.';
        setAnalyzeError(message);
        showToast(message);
      } finally {
        setAnalyzing(false);
      }
    },
    [profile, sources, showToast],
  );

  const handleSendTrainingInstruction = useCallback(
    async (instruction: string) => {
      setTraining(true);
      setTrainerError(null);
      const userMsg: TrainerMessage = {
        id: `msg-user-${Date.now()}`,
        role: 'user',
        content: instruction,
        timestamp: new Date().toISOString(),
      };
      const historyPayload = trainerMessages.slice(-10).map((m) => ({
        role: m.role,
        content: m.content,
      }));
      setTrainerMessages((prev) => [...prev, userMsg]);

      try {
        const resp = await fetch('/api/ai/train', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ instruction, profile, history: historyPayload }),
        });
        const data = (await resp.json()) as {
          assistantReply?: string;
          appliedChanges?: string[];
          updatedProfile?: {
            preferredLocations: string[];
            subjects: string[];
            classLevels: string[];
            curricula: string[];
            teachingModes: Array<'in_person' | 'online' | 'hybrid'>;
            minSalary: number;
            currency: string;
            maxDaysPerWeek: number;
            studentGenderPreference: 'any' | 'male' | 'female';
            customInstructions: string;
            dealbreakers: string[];
            weights?: TutorProfile['weights'];
            newRules?: Array<{
              label: string;
              category: TutorProfile['rules'][number]['category'];
              weight: TutorProfile['rules'][number]['weight'];
            }>;
            removeRuleLabels?: string[];
          };
          error?: string;
        };

        if (!resp.ok || !data.updatedProfile) {
          throw new Error(data.error || 'AI training update failed.');
        }

        const up = data.updatedProfile;
        const removeSet = new Set(
          (up.removeRuleLabels ?? []).map((label) => label.trim().toLowerCase()).filter(Boolean),
        );
        const addedRules = (up.newRules ?? []).map((rule, idx) => ({
          id: `rule-${Date.now()}-${idx}`,
          label: rule.label,
          category: rule.category,
          weight: rule.weight,
          createdAt: new Date().toISOString(),
        }));

        setProfile((prev) => {
          const keptRules = prev.rules.filter(
            (r) => !removeSet.has(r.label.trim().toLowerCase()),
          );
          return {
            ...prev,
            preferredLocations: up.preferredLocations,
            subjects: up.subjects,
            classLevels: up.classLevels,
            curricula: up.curricula,
            teachingModes: up.teachingModes.length > 0 ? up.teachingModes : prev.teachingModes,
            minSalary: Number.isFinite(up.minSalary) ? up.minSalary : prev.minSalary,
            currency: up.currency || prev.currency,
            maxDaysPerWeek: up.maxDaysPerWeek || prev.maxDaysPerWeek,
            studentGenderPreference: up.studentGenderPreference || prev.studentGenderPreference,
            customInstructions: up.customInstructions ?? prev.customInstructions,
            dealbreakers: up.dealbreakers,
            weights: up.weights ?? prev.weights,
            rules: [...addedRules, ...keptRules],
          };
        });

        const botMsg: TrainerMessage = {
          id: `msg-bot-${Date.now()}`,
          role: 'assistant',
          content: data.assistantReply || 'Got it — I saved that for next time.',
          appliedChanges: data.appliedChanges,
          timestamp: new Date().toISOString(),
        };
        setTrainerMessages((prev) => [...prev, botMsg]);
        if (data.appliedChanges && data.appliedChanges.length > 0) {
          showToast('Saved your instructions for next time.');
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Could not update AI trainer.';
        setTrainerError(message);
      } finally {
        setTraining(false);
      }
    },
    [profile, trainerMessages, showToast],
  );

  const handleAddSource = (source: Omit<TuitionSource, 'id' | 'lastSyncedAt' | 'postCount'>) => {
    const newSource: TuitionSource = {
      ...source,
      id: `src-${Date.now()}`,
      lastSyncedAt: null,
      postCount: 0,
      isSample: false,
    };
    setSources((prev) => [newSource, ...prev]);
    showToast(`Added "${newSource.name}".`);
  };

  const handleDeleteSource = (id: string) => {
    setSources((prev) => prev.filter((s) => s.id !== id));
    showToast('Source removed.');
  };

  const handleUpdateJobStatus = (id: string, status: JobStatus) => {
    setMatches((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
  };

  const handleDeleteJob = (id: string) => {
    setMatches((prev) => prev.filter((m) => m.id !== id));
    setSelectedJobId((prev) => (prev === id ? null : prev));
    showToast('Post deleted.');
  };

  const handleGiveFeedback = (job: TuitionMatch, feedback: 'liked' | 'disliked') => {
    setMatches((prev) =>
      prev.map((m) => (m.id === job.id ? { ...m, userFeedback: feedback } : m)),
    );
    const label = feedback === 'liked' ? 'good_match' : 'bad_match';
    setProfile((prev) => {
      const exists = prev.examples.some((ex) => ex.text === job.rawText);
      if (exists) return prev;
      return {
        ...prev,
        examples: [
          {
            id: `ex-${Date.now()}`,
            text: job.rawText.slice(0, 320),
            label,
            note: `${job.location} · ${job.subjects.join(', ')} · ${job.salaryText}`,
            createdAt: new Date().toISOString(),
          },
          ...prev.examples,
        ],
      };
    });
    showToast(
      feedback === 'liked'
        ? 'Saved as a good match example for AI Trainer.'
        : 'Saved as a skip example for AI Trainer.',
    );
  };

  const handleClearSamples = () => {
    setMatches((prev) => prev.filter((m) => !m.isSample));
    setSelectedJobId(null);
    showToast('Cleared sample posts.');
  };

  const handleClearTrainerChat = () => {
    setTrainerMessages(INITIAL_TRAINER_MESSAGES);
    setTrainerError(null);
    showToast('Chat cleared. Your saved instructions are still active.');
  };

  const strongCount = matches.filter((m) => m.status !== 'dismissed' && m.verdict === 'strong').length;
  const headerInfo = VIEW_TITLES[activeTab];

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        strongCount={strongCount}
        sourceCount={sources.length}
        ruleCount={profile.rules.length}
        fbConnected={fbStatus.connected}
        tutorName={profile.tutorName}
        locationCount={profile.preferredLocations.length}
        mobileOpen={mobileMenuOpen}
        onToggleMobile={setMobileMenuOpen}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200 pt-safe">
          <div className="px-4 sm:px-8 h-14 lg:h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="min-w-0">
                <h1 className="font-display text-lg font-semibold text-slate-900 truncate">
                  {headerInfo.title}
                </h1>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setAnalyzeSourceId(sources[0]?.id ?? null);
                setAnalyzeError(null);
                setAnalyzeOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
            >
              <Plus className="h-4 w-4" />
              <span>Analyze posts</span>
            </button>
          </div>
        </header>

        <OfflineBanner />

        {/* Main view */}
        <main
          className={`flex-1 px-4 sm:px-8 pt-6 max-w-[1440px] w-full mx-auto ${
            activeTab === 'trainer' ? 'pb-16 lg:pb-6' : 'pb-24 lg:pb-6'
          }`}
        >
          {activeTab === 'matches' && (
            <MatchesView
              matches={matches}
              sources={sources}
              selectedJobId={selectedJobId}
              mobileDetailOpen={mobileDetailOpen}
              onSelectJob={(id) => {
                setSelectedJobId(id);
                setMobileDetailOpen(Boolean(id));
              }}
              onCloseMobileDetail={() => setMobileDetailOpen(false)}
              onUpdateStatus={handleUpdateJobStatus}
              onDeleteJob={handleDeleteJob}
              onGiveFeedback={handleGiveFeedback}
              onOpenAnalyze={() => {
                setAnalyzeSourceId(sources[0]?.id ?? null);
                setAnalyzeError(null);
                setAnalyzeOpen(true);
              }}
              onClearSamples={handleClearSamples}
            />
          )}

          {activeTab === 'sources' && (
            <SourcesView
              sources={sources}
              fbConnected={fbStatus.connected}
              onAddSource={handleAddSource}
              onDeleteSource={handleDeleteSource}
              onOpenImport={(sourceId) => {
                setAnalyzeSourceId(sourceId);
                setAnalyzeError(null);
                setAnalyzeOpen(true);
              }}
              onFetchedPosts={handleAnalyzePosts}
              onGoToPermissions={() => setActiveTab('permissions')}
            />
          )}

          {activeTab === 'trainer' && (
            <TrainerView
              messages={trainerMessages}
              training={training}
              error={trainerError}
              onSendInstruction={handleSendTrainingInstruction}
              onClearChat={handleClearTrainerChat}
            />
          )}

          {activeTab === 'permissions' && (
            <PermissionsView
              fbStatus={fbStatus}
              onRefreshStatus={refreshFacebookStatus}
              onSyncedPagePosts={handleAnalyzePosts}
              onOpenManualImport={() => {
                setAnalyzeSourceId(sources[0]?.id ?? null);
                setAnalyzeError(null);
                setAnalyzeOpen(true);
              }}
            />
          )}
        </main>
      </div>

      <AnalyzeModal
        open={analyzeOpen}
        sources={sources}
        initialSourceId={analyzeSourceId}
        initialText={sharedDraftText}
        onConsumeInitialText={handleConsumeSharedDraft}
        analyzing={analyzing}
        error={analyzeError}
        onClose={() => setAnalyzeOpen(false)}
        onAnalyze={handleAnalyzePosts}
      />

      <MobileBottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        strongCount={strongCount}
      />

      {toast && (
        <button
          type="button"
          role="status"
          aria-live="polite"
          onClick={() => setToast(null)}
          className="fixed bottom-20 lg:bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 text-xs font-medium text-white bg-slate-900 rounded-lg shadow-lg max-w-[90vw] sm:max-w-md cursor-pointer"
        >
          {toast}
        </button>
      )}
    </div>
  );
}
