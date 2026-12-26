import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Bot,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import {
  getStarterPromptsForCurrency,
  type AssistantMessageRecord,
  type Currency,
} from '../lib/ledger';

interface AssistantPanelProps {
  currency: Currency;
  messages: AssistantMessageRecord[];
  isSending: boolean;
  onSendMessage: (text: string) => Promise<void>;
  onUndoTransaction: (transactionId: string) => Promise<void>;
  existingTransactionIds: Set<string>;
  onClose?: () => void;
  fullHeight?: boolean;
}

export function AssistantPanel({
  currency,
  messages,
  isSending,
  onSendMessage,
  onUndoTransaction,
  existingTransactionIds,
  onClose,
  fullHeight = false,
}: AssistantPanelProps) {
  const [input, setInput] = useState('');
  const [undoingId, setUndoingId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isSending]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    setInput('');
    await onSendMessage(trimmed);
  }

  async function handleStarterClick(prompt: string) {
    if (isSending) return;
    await onSendMessage(prompt);
  }

  async function handleUndo(txId: string) {
    try {
      setUndoingId(txId);
      await onUndoTransaction(txId);
    } finally {
      setUndoingId(null);
    }
  }

  const starterPrompts = getStarterPromptsForCurrency(currency);

  return (
    <aside
      className={`flex flex-col overflow-hidden rounded-2xl border border-[#E6E9F4] bg-white shadow-[0_4px_20px_rgba(30,41,59,0.06)] ${
        fullHeight ? 'h-[calc(100vh-8rem)] min-h-[520px]' : 'h-full min-h-[320px]'
      }`}
    >
      {/* Nora Header */}
      <div className="flex items-center justify-between border-b border-indigo-100 bg-gradient-to-r from-[#525CEB] to-[#6C63FF] px-4 py-3.5 text-white">
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-white/20 ring-1 ring-white/30">
            <Bot className="h-5 w-5 text-white" />
            <Sparkles className="absolute -right-1 -top-1 h-3.5 w-3.5 text-amber-300" />
          </div>
          <div>
            <h2 className="text-sm font-bold leading-tight">Nora · AI Assistant</h2>
            <p className="text-[11px] text-indigo-100/90">
              Grounded in your live {currency} ledger, banks &amp; cards
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold">
            {currency}
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-white/80 hover:bg-white/15 hover:text-white"
              aria-label="Close Nora panel"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.length === 0 ? (
          <div className="space-y-3">
            <div className="rounded-2xl rounded-tl-md bg-[#F5F6FC] px-3.5 py-3 text-sm text-slate-700 ring-1 ring-[#E6E9F4]">
              Hi, I&apos;m <span className="font-semibold text-[#525CEB]">Nora</span>. Tell me an
              expense with its bank or card to log it automatically, or ask about your{' '}
              <span className="font-semibold">{currency}</span> balances, card due dates,
              payable/receivable deadlines, or Gold &amp; Silver holdings.
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Try asking Nora
              </p>
              <div className="flex flex-col gap-2">
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={isSending}
                    onClick={() => handleStarterClick(prompt)}
                    className="min-h-[40px] rounded-xl border border-[#E6E9F4] bg-white px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:border-[#525CEB]/60 hover:bg-[#F3F4FF] hover:text-[#3A43C4] disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const canUndo =
                Boolean(msg.actionTransactionId) &&
                existingTransactionIds.has(msg.actionTransactionId!);

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                      isUser
                        ? 'rounded-tr-md bg-[#525CEB] text-white'
                        : 'rounded-tl-md bg-[#F5F6FC] text-slate-800 ring-1 ring-[#E6E9F4]'
                    }`}
                  >
                    {msg.content}
                  </div>

                  {msg.actionSummary && (
                    <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-900">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span className="font-medium">{msg.actionSummary}</span>
                      {canUndo && msg.actionTransactionId ? (
                        <button
                          type="button"
                          disabled={undoingId === msg.actionTransactionId}
                          onClick={() => handleUndo(msg.actionTransactionId!)}
                          className="ml-1 inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100"
                        >
                          <RotateCcw className="h-3 w-3" />
                          {undoingId === msg.actionTransactionId ? 'Undoing...' : 'Undo'}
                        </button>
                      ) : (
                        <span className="text-[11px] text-emerald-700/70">Reverted</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {isSending && (
              <div className="flex items-center gap-2 rounded-2xl rounded-tl-md bg-[#F5F6FC] px-3.5 py-2.5 text-xs font-medium text-slate-500 ring-1 ring-[#E6E9F4]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#525CEB]" />
                Nora is checking your {currency} ledger...
              </div>
            )}
          </>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Quick Starter Strip */}
      {messages.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto border-t border-slate-100 bg-[#F8F9FD] px-3 py-2">
          {starterPrompts.slice(0, 2).map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isSending}
              onClick={() => handleStarterClick(prompt)}
              className="shrink-0 rounded-full border border-[#E6E9F4] bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-[#525CEB] hover:text-[#3A43C4]"
            >
              {prompt.length > 36 ? `${prompt.slice(0, 36)}…` : prompt}
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <form onSubmit={handleSubmit} className="border-t border-slate-100 bg-white p-3">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={500}
            placeholder={
              currency === 'INR'
                ? 'e.g. "Spent ₹480 on credit card at Swiggy"...'
                : 'e.g. "Spent 65 AED on credit card at Jones"...'
            }
            className="min-h-[42px] flex-1 rounded-xl border border-[#E6E9F4] bg-[#F8F9FD] px-3.5 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-[#525CEB] focus:bg-white focus:ring-2 focus:ring-[#525CEB]/15"
          />
          <button
            type="submit"
            disabled={isSending || !input.trim()}
            className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl bg-[#525CEB] text-white shadow-sm transition hover:bg-[#434CD8] disabled:opacity-45"
            aria-label="Send message to Nora"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </aside>
  );
}
