import { GoogleGenAI } from '@google/genai';
import type { TutorProfile } from '../src/types.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
    (err as Error & { statusCode?: number }).statusCode = 500;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function summarizeProfileForPrompt(profile: TutorProfile): string {
  return JSON.stringify(
    {
      preferredLocations: profile.preferredLocations,
      subjects: profile.subjects,
      classLevels: profile.classLevels,
      curricula: profile.curricula,
      teachingModes: profile.teachingModes,
      minSalary: `${profile.minSalary} ${profile.currency}/month`,
      maxDaysPerWeek: profile.maxDaysPerWeek,
      studentGenderPreference: profile.studentGenderPreference,
      customInstructions: profile.customInstructions,
      dealbreakers: profile.dealbreakers,
      rules: profile.rules.map((r) => ({
        category: r.category,
        weight: r.weight,
        rule: r.label,
      })),
      examples: profile.examples.slice(-8).map((e) => ({
        label: e.label,
        postSnippet: e.text.slice(0, 300),
        reason: e.note,
      })),
      weights: profile.weights,
    },
    null,
    2,
  );
}

export interface AnalyzedPostOutput {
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
  mode: 'in_person' | 'online' | 'hybrid' | 'unspecified';
  contactInfo: string;
  matchScore: number;
  verdict: 'strong' | 'good' | 'partial' | 'skip';
  matchedReasons: string[];
  concerns: string[];
  recommendedReply: string;
}

export async function analyzeTuitionPosts(
  posts: string[],
  profile: TutorProfile,
  sourceName: string,
): Promise<AnalyzedPostOutput[]> {
  const ai = getGeminiClient();

  const systemInstruction = `You are an expert tuition job analyst for tutors.
Given a tutor's trained matching profile and a batch of raw social media posts (from Facebook groups, pages, WhatsApp, Telegram, or web boards), extract structured details from EVERY post and evaluate how closely each post matches the tutor's criteria.

Scoring guidelines:
- Apply the tutor's weights (location, subject, salary, schedule, preferences) to calculate matchScore from 0 to 100.
- Heavily penalize any post that triggers a dealbreaker (usually score 0–35, verdict "skip").
- Treat positive/negative examples as calibration anchors for tone, quality, and preferences.
- If a post is unrelated spam/chatter rather than a tuition job, set matchScore <= 10, verdict "skip", and explain why in concerns.
- Keep titles concise (max 8 words). Keep matchedReasons and concerns factual, specific, and short (max 4 bullets each).
- Write a natural, polite, ready-to-send recommendedReply tailored to the post details (no placeholders like "[Your Name]" when tutorName is available).
- Use numeric salaryAmount when a clear number is stated (monthly equivalent if possible), otherwise null.
- Derive verdict strictly from score: >=82 "strong", 64-81 "good", 42-63 "partial", <42 "skip".`;

  const prompt = `Tutor Name: ${profile.tutorName || 'Tutor'}
Source Channel: ${sourceName}

Trained Matching Profile:
${summarizeProfileForPrompt(profile)}

Posts to Analyze (${posts.length}):
${posts.map((p, idx) => `--- POST ${idx + 1} ---\n${p}`).join('\n\n')}`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: systemInstruction,
    input: prompt,
    store: false,
    generation_config: {
      thinking_level: 'low',
    },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            postIndex: { type: 'integer' },
            title: { type: 'string' },
            location: { type: 'string' },
            subjects: { type: 'array', items: { type: 'string' } },
            classLevel: { type: 'string' },
            medium: { type: 'string' },
            salaryText: { type: 'string' },
            salaryAmount: { type: 'number', nullable: true },
            currency: { type: 'string' },
            daysPerWeek: { type: 'string' },
            schedule: { type: 'string' },
            studentGender: { type: 'string' },
            mode: { type: 'string', enum: ['in_person', 'online', 'hybrid', 'unspecified'] },
            contactInfo: { type: 'string' },
            matchScore: { type: 'integer' },
            verdict: { type: 'string', enum: ['strong', 'good', 'partial', 'skip'] },
            matchedReasons: { type: 'array', items: { type: 'string' } },
            concerns: { type: 'array', items: { type: 'string' } },
            recommendedReply: { type: 'string' },
          },
          required: [
            'postIndex',
            'title',
            'location',
            'subjects',
            'classLevel',
            'medium',
            'salaryText',
            'currency',
            'daysPerWeek',
            'schedule',
            'studentGender',
            'mode',
            'contactInfo',
            'matchScore',
            'verdict',
            'matchedReasons',
            'concerns',
            'recommendedReply',
          ],
        },
      },
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('The AI analyzer returned an empty response. Please try again.');
  }

  const parsed = JSON.parse(rawText) as Array<AnalyzedPostOutput & { postIndex?: number }>;
  if (!Array.isArray(parsed)) {
    throw new Error('Unexpected response format from AI analyzer.');
  }

  return parsed.map((item, idx) => {
    const sourceIdx =
      typeof item.postIndex === 'number' && item.postIndex >= 1 && item.postIndex <= posts.length
        ? item.postIndex - 1
        : Math.min(idx, posts.length - 1);
    const score = Math.max(0, Math.min(100, Math.round(Number(item.matchScore) || 0)));
    const verdict =
      score >= 82 ? 'strong' : score >= 64 ? 'good' : score >= 42 ? 'partial' : 'skip';

    return {
      rawText: posts[sourceIdx] ?? posts[0] ?? '',
      title: String(item.title || 'Tuition Job Opportunity').slice(0, 120),
      location: String(item.location || 'Not specified'),
      subjects: Array.isArray(item.subjects) ? item.subjects.map(String).slice(0, 8) : [],
      classLevel: String(item.classLevel || 'Unspecified'),
      medium: String(item.medium || 'Unspecified'),
      salaryText: String(item.salaryText || 'Negotiable'),
      salaryAmount:
        typeof item.salaryAmount === 'number' && Number.isFinite(item.salaryAmount)
          ? item.salaryAmount
          : null,
      currency: String(item.currency || profile.currency || 'BDT'),
      daysPerWeek: String(item.daysPerWeek || 'Unspecified'),
      schedule: String(item.schedule || 'Flexible'),
      studentGender: String(item.studentGender || 'Unspecified'),
      mode:
        item.mode === 'in_person' || item.mode === 'online' || item.mode === 'hybrid'
          ? item.mode
          : 'unspecified',
      contactInfo: String(item.contactInfo || 'Check original post'),
      matchScore: score,
      verdict,
      matchedReasons: Array.isArray(item.matchedReasons)
        ? item.matchedReasons.map(String).slice(0, 6)
        : [],
      concerns: Array.isArray(item.concerns) ? item.concerns.map(String).slice(0, 6) : [],
      recommendedReply: String(item.recommendedReply || ''),
    };
  });
}

export interface TrainingHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface TrainingUpdateOutput {
  assistantReply: string;
  appliedChanges: string[];
  updatedProfile: {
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
    weights: {
      location: number;
      subject: number;
      salary: number;
      schedule: number;
      preferences: number;
    };
    newRules: Array<{
      label: string;
      category: 'location' | 'subject' | 'salary' | 'schedule' | 'preference' | 'dealbreaker';
      weight: 'must_have' | 'preferred' | 'avoid';
    }>;
    removeRuleLabels: string[];
  };
}

export async function trainMatchingProfile(
  instruction: string,
  profile: TutorProfile,
  history: TrainingHistoryMessage[] = [],
): Promise<TrainingUpdateOutput> {
  const ai = getGeminiClient();

  const systemInstruction = `You are TutorScout's conversational AI assistant. There are NO forms or settings boxes in the training screen — the user trains and directs you completely through natural chat.

You handle every kind of request smoothly:
1. Teaching new criteria for next time (locations, subjects, class levels, curricula, pay floor, days/week, timing, online vs in-person, gender requirements, dealbreakers, tone for draft replies, or any custom instruction).
2. Adjusting priorities (updating numeric weights for location, subject, salary, schedule, preferences so they roughly balance around 100).
3. Removing, changing, or undoing past preferences or rules when asked (list any deleted rule labels in removeRuleLabels).
4. Answering questions about what you currently remember (leave profile values unchanged and return an empty appliedChanges array if the user is just asking a question like "what do you remember?").

Rules:
- Preserve all existing profile values unless the user explicitly asks to change, replace, or remove them.
- Record nuanced or future-looking instructions verbatim or concisely in customInstructions so they are ALWAYS applied next time posts are analyzed.
- Put short, human-readable confirmations of every actual edit in appliedChanges (empty array if no edits were made).
- Reply warmly and naturally like a smart personal assistant confirming what you'll do next time. Keep replies crisp and conversational.`;

  const recentTranscript = history
    .slice(-10)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content.slice(0, 600)}`)
    .join('\n');

  const prompt = `Current Saved Memory / Profile:
${summarizeProfileForPrompt(profile)}

${recentTranscript ? `Recent Conversation:\n${recentTranscript}\n\n` : ''}Latest User Message:
"${instruction}"`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: systemInstruction,
    input: prompt,
    store: false,
    generation_config: {
      thinking_level: 'low',
    },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          assistantReply: { type: 'string' },
          appliedChanges: { type: 'array', items: { type: 'string' } },
          updatedProfile: {
            type: 'object',
            properties: {
              preferredLocations: { type: 'array', items: { type: 'string' } },
              subjects: { type: 'array', items: { type: 'string' } },
              classLevels: { type: 'array', items: { type: 'string' } },
              curricula: { type: 'array', items: { type: 'string' } },
              teachingModes: {
                type: 'array',
                items: { type: 'string', enum: ['in_person', 'online', 'hybrid'] },
              },
              minSalary: { type: 'number' },
              currency: { type: 'string' },
              maxDaysPerWeek: { type: 'integer' },
              studentGenderPreference: { type: 'string', enum: ['any', 'male', 'female'] },
              customInstructions: { type: 'string' },
              dealbreakers: { type: 'array', items: { type: 'string' } },
              weights: {
                type: 'object',
                properties: {
                  location: { type: 'integer' },
                  subject: { type: 'integer' },
                  salary: { type: 'integer' },
                  schedule: { type: 'integer' },
                  preferences: { type: 'integer' },
                },
                required: ['location', 'subject', 'salary', 'schedule', 'preferences'],
              },
              newRules: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    category: {
                      type: 'string',
                      enum: ['location', 'subject', 'salary', 'schedule', 'preference', 'dealbreaker'],
                    },
                    weight: { type: 'string', enum: ['must_have', 'preferred', 'avoid'] },
                  },
                  required: ['label', 'category', 'weight'],
                },
              },
              removeRuleLabels: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: [
              'preferredLocations',
              'subjects',
              'classLevels',
              'curricula',
              'teachingModes',
              'minSalary',
              'currency',
              'maxDaysPerWeek',
              'studentGenderPreference',
              'customInstructions',
              'dealbreakers',
              'weights',
              'newRules',
              'removeRuleLabels',
            ],
          },
        },
        required: ['assistantReply', 'appliedChanges', 'updatedProfile'],
      },
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('The AI trainer returned an empty response. Please try again.');
  }
  return JSON.parse(rawText) as TrainingUpdateOutput;
}

export function formatGeminiError(err: unknown): { status: number; message: string } {
  const e = err as { status?: number; statusCode?: number; message?: string };
  const raw = e?.message || 'Unexpected AI service error.';
  const status = e?.status || e?.statusCode || 500;

  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || status === 403) {
    return {
      status: 403,
      message: 'Please check your GEMINI_API_KEY in Settings > Secrets and try again.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return {
      status: 429,
      message: 'API rate limit or quota reached. Please wait a moment or check your billing key in Settings > Secrets.',
    };
  }
  return { status: status >= 400 && status < 600 ? status : 500, message: raw };
}
