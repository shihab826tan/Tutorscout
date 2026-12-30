export type SourcePlatform =
  | 'facebook_group'
  | 'facebook_page'
  | 'whatsapp'
  | 'telegram'
  | 'web_feed';

export type SourceAccessMode = 'oauth_graph' | 'public_feed' | 'manual_import';

export type SourceStatus = 'ready' | 'connected' | 'needs_import' | 'error';

export interface TuitionSource {
  id: string;
  name: string;
  url: string;
  platform: SourcePlatform;
  accessMode: SourceAccessMode;
  status: SourceStatus;
  lastSyncedAt: string | null;
  postCount: number;
  notes: string;
  isSample?: boolean;
}

export type MatchVerdict = 'strong' | 'good' | 'partial' | 'skip';

export type JobStatus = 'new' | 'saved' | 'applied' | 'dismissed';

export type TeachingMode = 'in_person' | 'online' | 'hybrid' | 'unspecified';

export interface TuitionMatch {
  id: string;
  sourceId: string;
  sourceName: string;
  sourceUrl: string;
  postedAt: string;
  rawText: string;
  title: string;
  location: string;
  subjects: string[];
  classLevel: string;
  medium: string;
  salaryText: string;
  salaryAmount: number | null;
  currency: string;
  daysPerWeek: string;
  schedule: string;
  studentGender: string;
  mode: TeachingMode;
  contactInfo: string;
  matchScore: number;
  verdict: MatchVerdict;
  matchedReasons: string[];
  concerns: string[];
  recommendedReply: string;
  status: JobStatus;
  userFeedback?: 'liked' | 'disliked';
  analyzedAt: string;
  isSample?: boolean;
}

export interface TrainingRule {
  id: string;
  label: string;
  category: 'location' | 'subject' | 'salary' | 'schedule' | 'preference' | 'dealbreaker';
  weight: 'must_have' | 'preferred' | 'avoid';
  createdAt: string;
}

export interface TrainingExample {
  id: string;
  text: string;
  label: 'good_match' | 'bad_match';
  note: string;
  createdAt: string;
}

export interface TrainerMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  appliedChanges?: string[];
  timestamp: string;
}

export interface MatchingWeights {
  location: number;
  subject: number;
  salary: number;
  schedule: number;
  preferences: number;
}

export interface TutorProfile {
  tutorName: string;
  bio: string;
  preferredLocations: string[];
  subjects: string[];
  classLevels: string[];
  curricula: string[];
  teachingModes: ('in_person' | 'online' | 'hybrid')[];
  minSalary: number;
  currency: string;
  maxDaysPerWeek: number;
  studentGenderPreference: 'any' | 'male' | 'female';
  customInstructions: string;
  dealbreakers: string[];
  rules: TrainingRule[];
  examples: TrainingExample[];
  weights: MatchingWeights;
}

export interface AppRouteState {
  tab: 'matches' | 'sources' | 'trainer' | 'permissions';
}

export interface FacebookAuthStatus {
  configured: boolean;
  connected: boolean;
  userName?: string;
  userId?: string;
  scopes?: string[];
  pages?: Array<{ id: string; name: string; category?: string }>;
  groupsNote?: string;
}
