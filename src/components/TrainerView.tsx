import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Loader2 } from 'lucide-react';
import type { TrainerMessage } from '../types';

interface TrainerViewProps {
  messages: TrainerMessage[];
  training: boolean;
  error: string | null;
  onSendInstruction: (instruction: string) => Promise<void>;
  onClearChat: () => void;
}

const STARTER_PROMPTS = [
  'Next time, prioritize Dhanmondi, Banani, and online tutoring',
  'Only show jobs paying at least 10,000 BDT for 3 days a week max',
  'Skip any female-only tutor or primary school posts',
  'What do you currently remember about my preferences?',
];

export function TrainerView({
  messages,
  training,
  error,
  onSendInstruction,
  onClearChat,
}: TrainerViewProps) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, training]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || training) return;
    setInput('');
    await onSendInstruction(trimmed);
  };

  const handleQuickPrompt = async (text: string) => {
    if (training) return;
    await onSendInstruction(text);
  };

  const isFreshConversation = messages.length <= 1;

  return (
    <div className="flex flex-col min-h-[calc(100vh-3.5rem-4rem-3rem)] lg:min-h-[calc(100vh-4rem-3rem)] max-w-3xl mx-auto w-full">
      {/* Subtle top action row — no box */}
      <div className="flex items-center justify-between pb-4 text-xs text-slate-500">
        <span>Everything you tell me here is remembered for future post scans.</span>
        {messages.length > 1 && (
          <button
            type="button"
            onClick={onClearChat}
            className="text-slate-500 hover:text-slate-900 underline-offset-4 hover:underline whitespace-nowrap shrink-0 ml-4"
          >
            Clear chat
          </button>
        )}
      </div>

      {/* Pure open-canvas chat stream — no outer box */}
      <div
        className="flex-1 space-y-6 pb-8"
        role="log"
        aria-live="polite"
        aria-label="AI Trainer conversation"
      >
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          if (isUser) {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[82%] sm:max-w-[75%] rounded-2xl rounded-br-sm bg-teal-700 px-4 py-3 text-[15px] leading-relaxed text-white">
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                </div>
              </div>
            );
          }

          return (
            <div key={msg.id} className="flex flex-col items-start max-w-[92%] sm:max-w-[86%]">
              <span className="text-xs font-medium text-teal-700 mb-1">TutorScout</span>
              <p className="text-[15px] leading-relaxed text-slate-800 whitespace-pre-wrap">
                {msg.content}
              </p>
              {msg.appliedChanges && msg.appliedChanges.length > 0 && (
                <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                  <span className="font-medium text-slate-700">Saved for next time:</span>{' '}
                  {msg.appliedChanges.join(' · ')}
                </p>
              )}
            </div>
          );
        })}

        {isFreshConversation && !training && (
          <div className="pt-2 flex flex-col items-start gap-2">
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void handleQuickPrompt(prompt)}
                className="text-left text-sm text-slate-600 hover:text-teal-700 transition-colors underline-offset-4 hover:underline"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        {training && (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
            <span>Remembering your instruction...</span>
          </div>
        )}

        {error && (
          <p role="alert" className="text-sm text-rose-700">
            {error}
          </p>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Docked bottom message composer */}
      <div className="sticky bottom-16 lg:bottom-0 bg-slate-50/95 backdrop-blur-sm pt-3 pb-2">
        <form
          onSubmit={handleSubmit}
          className="flex items-end gap-2 bg-white border border-slate-200 rounded-2xl px-4 py-2.5 shadow-xs focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/15 transition-all"
        >
          <label htmlFor="trainer-chat-input" className="sr-only">
            Tell TutorScout what to do next time
          </label>
          <textarea
            ref={textareaRef}
            id="trainer-chat-input"
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSubmit();
              }
            }}
            placeholder="Tell me what to detect, prioritize, or skip next time..."
            className="flex-1 bg-transparent py-1.5 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none resize-none max-h-40"
          />
          <button
            type="submit"
            disabled={training || !input.trim()}
            aria-label="Send instruction"
            className="h-9 w-9 shrink-0 rounded-full bg-teal-700 text-white flex items-center justify-center hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-400 transition-colors"
          >
            {training ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowUp className="h-4 w-4" />
            )}
          </button>
        </form>
        <p className="mt-2 text-center text-[11px] text-slate-400">
          Press Enter to send · Shift+Enter for a new line
        </p>
      </div>
    </div>
  );
}
