import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { Plus, RotateCcw, Save, Send, Trash2 } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { del, get, patch, post } from '../lib/api';
import type { AgentBot, BotChatMessage, BotChatResponse } from '../types';
import { Spinner } from '../components/ui/Spinner';
import { ErrorState } from '../components/ui/States';

const SLOTS = [1, 2, 3, 4, 5];

function fallbackName(slot: number): string {
  return `Bot ${slot}`;
}

export function BotSettingsPage() {
  const { slot: slotParam } = useParams<{ slot: string }>();
  const slot = Number(slotParam);
  const { toast } = useToast();
  const qc = useQueryClient();

  const [name, setName] = useState('');
  const [persona, setPersona] = useState('');
  const [instructions, setInstructions] = useState('');
  const [steps, setSteps] = useState<string[]>(['']);
  const [basePrompt, setBasePrompt] = useState('');
  const [sample, setSample] = useState({
    lead_name: 'Practice lead',
    lead_phone: '+27000000000',
    lead_email: 'practice@example.com',
    lead_branch: '',
    lead_campaign: 'Practice',
  });
  const [draft, setDraft] = useState('');

  const valid = SLOTS.includes(slot);

  const botQuery = useQuery<AgentBot>({
    queryKey: ['bot', slot],
    queryFn: () => get<AgentBot>(`/api/bots/${slot}`),
    enabled: valid,
  });

  const chatQuery = useQuery<BotChatResponse>({
    queryKey: ['bot-chat', slot],
    queryFn: () => get<BotChatResponse>(`/api/bots/${slot}/chat`),
    enabled: valid,
  });

  useEffect(() => {
    const bot = botQuery.data;
    if (!bot) return;
    setName(bot.name || fallbackName(bot.slot));
    setPersona(bot.persona || '');
    setInstructions(bot.instructions || '');
    setSteps(bot.steps.length ? bot.steps : ['']);
    setBasePrompt(bot.base_prompt || '');
  }, [botQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      patch<AgentBot>(`/api/bots/${slot}`, {
        name,
        persona,
        instructions,
        steps,
        base_prompt: basePrompt,
      }),
    onSuccess: (saved) => {
      qc.setQueryData(['bot', slot], saved);
      qc.invalidateQueries({ queryKey: ['bots'] });
      toast('success', `${saved.name} saved.`);
    },
    onError: (err: Error) => toast('error', `Failed to save: ${err.message}`),
  });

  const chatMutation = useMutation({
    mutationFn: (message: string) =>
      post<BotChatResponse>(`/api/bots/${slot}/chat`, { message, ...sample }),
    onSuccess: (data) => {
      qc.setQueryData(['bot-chat', slot], data);
    },
    onError: (err: Error) => toast('error', `Practice chat failed: ${err.message}`),
  });

  const resetMutation = useMutation({
    mutationFn: () => del<{ ok: boolean }>(`/api/bots/${slot}/chat`),
    onSuccess: () => {
      qc.setQueryData(['bot-chat', slot], { messages: [] });
      toast('success', 'Practice chat reset.');
    },
    onError: (err: Error) => toast('error', `Failed to reset: ${err.message}`),
  });

  if (!valid) {
    return <ErrorState message="Bot not found" />;
  }

  if (botQuery.isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spinner size="lg" />
      </div>
    );
  }

  if (botQuery.error) {
    return <ErrorState message={(botQuery.error as Error).message} onRetry={() => botQuery.refetch()} />;
  }

  const savedName = botQuery.data?.name || fallbackName(slot);
  const title = name.trim() || fallbackName(slot);
  const messages: BotChatMessage[] = chatQuery.data?.messages ?? [];

  function updateStep(index: number, value: string) {
    setSteps((prev) => prev.map((step, i) => (i === index ? value : step)));
  }

  function addStep() {
    setSteps((prev) => [...prev, '']);
  }

  function removeStep(index: number) {
    setSteps((prev) => (prev.length <= 1 ? [''] : prev.filter((_, i) => i !== index)));
  }

  function handleChat(e: React.FormEvent) {
    e.preventDefault();
    const message = draft.trim();
    if (!message || chatMutation.isPending) return;
    setDraft('');
    chatMutation.mutate(message);
  }

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 mb-1">
            <span>Dashboard</span>
            <span>/</span>
            <span>Bots</span>
            <span>/</span>
            <span className="text-indigo-600">{title}</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{title}</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Tune this bot. Shared rules apply to every slot. Live lead facts are filled in when a message is sent.
          </p>
        </div>
        <button
          type="button"
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
          className="btn-primary"
        >
          {saveMutation.isPending ? <Spinner size="sm" /> : <Save size={16} />}
          Save bot
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="space-y-6">
          <div className="card p-6 space-y-4 bg-white">
            <label className="label">Name</label>
            <input
              className="input"
              maxLength={64}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={fallbackName(slot)}
            />
            <label className="label">Persona</label>
            <textarea
              className="input min-h-[120px]"
              value={persona}
              onChange={(e) => setPersona(e.target.value)}
              placeholder="Who this bot is, in a few sentences"
            />
            <label className="label">Instructions</label>
            <textarea
              className="input min-h-[160px]"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="How this bot should talk and what it must not do"
            />
            <div className="flex items-center justify-between">
              <label className="label mb-0">Steps</label>
              <button type="button" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700" onClick={addStep}>
                <span className="inline-flex items-center gap-1"><Plus size={12} /> Add step</span>
              </button>
            </div>
            <ol className="space-y-2">
              {steps.map((step, index) => (
                <li key={index} className="flex gap-2">
                  <span className="text-xs font-mono text-slate-400 pt-3 w-5 shrink-0">{index + 1}.</span>
                  <textarea
                    className="input min-h-[64px]"
                    value={step}
                    onChange={(e) => updateStep(index, e.target.value)}
                    placeholder="What to do at this step"
                  />
                  <button
                    type="button"
                    className="text-slate-400 hover:text-rose-600 p-2"
                    onClick={() => removeStep(index)}
                    aria-label={`Remove step ${index + 1}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ol>
          </div>

          <div className="card p-6 space-y-4 bg-white">
            <div>
              <h2 className="font-bold text-slate-900 text-base">Rules every bot follows</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Editing this changes every bot. Tool rules, booking rules, and what the model must not invent live here.
              </p>
            </div>
            <textarea
              className="input min-h-[240px] font-mono text-xs"
              value={basePrompt}
              onChange={(e) => setBasePrompt(e.target.value)}
            />
          </div>
        </div>

        <div className="card p-6 bg-white flex flex-col min-h-[640px]">
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4 mb-4">
            <div>
              <h2 className="font-bold text-slate-900 text-base">Practice chat</h2>
              <p className="text-xs text-slate-500 mt-0.5">{savedName} sandbox. No WhatsApp send, no real booking.</p>
            </div>
            <button
              type="button"
              className="btn-secondary text-xs"
              onClick={() => resetMutation.mutate()}
              disabled={resetMutation.isPending}
            >
              <RotateCcw size={14} />
              Reset
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
            <input
              className="input text-xs"
              placeholder="Sample name"
              value={sample.lead_name}
              onChange={(e) => setSample((prev) => ({ ...prev, lead_name: e.target.value }))}
            />
            <input
              className="input text-xs"
              placeholder="Sample phone"
              value={sample.lead_phone}
              onChange={(e) => setSample((prev) => ({ ...prev, lead_phone: e.target.value }))}
            />
            <input
              className="input text-xs"
              placeholder="Sample email"
              value={sample.lead_email}
              onChange={(e) => setSample((prev) => ({ ...prev, lead_email: e.target.value }))}
            />
            <input
              className="input text-xs"
              placeholder="Sample branch"
              value={sample.lead_branch}
              onChange={(e) => setSample((prev) => ({ ...prev, lead_branch: e.target.value }))}
            />
            <input
              className="input text-xs sm:col-span-2"
              placeholder="Sample campaign"
              value={sample.lead_campaign}
              onChange={(e) => setSample((prev) => ({ ...prev, lead_campaign: e.target.value }))}
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-3 mb-4 pr-1">
            {messages.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-10">Send a practice message to see how this bot replies.</p>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-xl px-3.5 py-2.5 text-sm whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-indigo-50 text-slate-800 ml-8'
                      : 'bg-slate-50 text-slate-800 mr-8'
                  }`}
                >
                  {msg.content}
                </div>
              ))
            )}
            {chatMutation.isPending && (
              <div className="text-xs text-slate-400">Thinking…</div>
            )}
          </div>

          <form onSubmit={handleChat} className="flex gap-2">
            <input
              className="input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Type a practice reply"
            />
            <button type="submit" className="btn-primary shrink-0" disabled={chatMutation.isPending || !draft.trim()}>
              <Send size={16} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
