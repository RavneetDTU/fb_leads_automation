import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Send, UserCheck } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { apiUrl, get, post } from '../../lib/api';
import { deliveryLabelClass, outboundDeliveryLabel } from '../../lib/deliveryStatus';
import type { OtherChatListItem, OtherMessage } from '../../types';
import { EmptyState, ErrorState } from '../ui/States';
import { Spinner } from '../ui/Spinner';
import { ChatImage } from './ChatImage';
import { MessageBody } from './MessageBody';

const POLL_MS = 10_000;

function messageMedia(msg: OtherMessage): { kind: string; file: string } | null {
  const media = msg.template_params?.media;
  if (!media || typeof media !== 'object') return null;
  const kind = String((media as { kind?: unknown }).kind || '');
  const file = String((media as { file?: unknown }).file || '');
  if (!file.startsWith('data/')) return null;
  return { kind, file };
}

function getInitials(name: string): string {
  if (!name) return '?';
  return name
    .trim()
    .split(/\s+/)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

interface OtherChatThreadProps {
  chatId: string;
  chat?: OtherChatListItem;
}

export function OtherChatThread({ chatId, chat }: OtherChatThreadProps) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [message, setMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const messagesQuery = useQuery<OtherMessage[]>({
    queryKey: ['other-messages', chatId],
    queryFn: async () => {
      const rows = await get<OtherMessage[]>(`/api/inbox/others/${chatId}/messages`);
      qc.invalidateQueries({ queryKey: ['other-chats'] });
      return rows;
    },
    refetchInterval: POLL_MS,
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messagesQuery.data]);

  useEffect(() => {
    setMessage('');
  }, [chatId]);

  const sendMutation = useMutation({
    mutationFn: (body: string) =>
      post<OtherMessage>(`/api/inbox/others/${chatId}/messages`, { body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['other-messages', chatId] });
      qc.invalidateQueries({ queryKey: ['other-chats'] });
      setMessage('');
    },
    onError: (err: Error) => {
      toast('error', `Failed to send: ${err.message}`);
    },
  });

  function handleSend() {
    if (!message.trim()) return;
    sendMutation.mutate(message.trim());
  }

  const title = chat?.display_name || chat?.phone || 'Chat';

  return (
    <div className="flex flex-col flex-1 h-full min-h-0 bg-[#E5DDD5]/20">
      <div className="flex items-center justify-between gap-3 px-4 py-3 bg-white border-b border-slate-200 shadow-sm z-10 shrink-0">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-700 border border-slate-200 shadow-sm shrink-0">
            {getInitials(title)}
          </div>
          <div className="min-w-0">
            <p className="font-bold text-slate-900 text-sm leading-tight truncate">{title}</p>
            <p className="text-xs font-mono text-slate-500 mt-0.5 truncate">{chat?.phone ?? ''}</p>
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-4 bg-[#F0F2F5]/80">
        {messagesQuery.isLoading ? (
          <div className="flex justify-center py-12"><Spinner size="md" /></div>
        ) : messagesQuery.error ? (
          <ErrorState message={(messagesQuery.error as Error).message} onRetry={messagesQuery.refetch} />
        ) : (messagesQuery.data ?? []).length === 0 ? (
          <EmptyState title="No messages yet" description="Inbound replies from this number will appear here." />
        ) : (
          (messagesQuery.data ?? []).map((msg) => {
            const isOut = msg.direction === 'outbound';
            const isHuman = msg.sender === 'human';
            const media = messageMedia(msg);
            const showText = Boolean(msg.body) && msg.body !== '[non-text message]';
            const deliveryLabel = isOut ? outboundDeliveryLabel(msg.delivery_status) : null;
            const isFailed = deliveryLabel === 'FAILED';
            return (
              <div key={msg.id} className={`flex min-w-0 ${isOut ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[65%] min-w-0 flex flex-col ${isOut ? 'items-end' : 'items-start'}`}>
                  <div className="flex items-center gap-1.5 mb-1 px-1">
                    {isHuman && isOut ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-semibold text-[10px]">
                        <UserCheck size={11} /> Human Agent
                      </span>
                    ) : isOut ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-semibold text-[10px]">
                        Sent
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-500 font-medium">Contact</span>
                    )}
                  </div>

                  <div
                    className={`relative max-w-full min-w-0 overflow-hidden px-4 py-2.5 text-sm leading-relaxed shadow-sm transition-all ${
                      isOut
                        ? `bg-[#DCF8C6] text-slate-900 rounded-2xl rounded-tr-xs border ${
                            isFailed ? 'border-rose-300' : 'border-[#C5E8AC]'
                          }`
                        : 'bg-white text-slate-900 rounded-2xl rounded-tl-xs border border-slate-200/80'
                    }`}
                  >
                    {(media?.kind === 'image' || media?.kind === 'sticker') && (
                      <ChatImage
                        src={apiUrl(`/api/inbox/message-media?file=${encodeURIComponent(media.file)}`)}
                        className="w-full max-h-72 object-cover bg-slate-100"
                      />
                    )}
                    {showText && <MessageBody text={msg.body} />}

                    <div className="flex items-center justify-end gap-1.5 text-[10px] mt-1 select-none">
                      {deliveryLabel && (
                        <span className={deliveryLabelClass(deliveryLabel)}>({deliveryLabel})</span>
                      )}
                      <span className={isFailed ? 'text-rose-600' : 'text-slate-500'}>
                        {format(new Date(msg.created_at), 'MMM d, yyyy HH:mm')}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 bg-white border-t border-slate-200 shadow-sm shrink-0">
        <div className="flex items-center gap-3">
          <input
            type="text"
            placeholder="Type a WhatsApp message…"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
            className="input flex-1 rounded-full px-5 py-2.5 bg-slate-50 border-slate-200 focus:bg-white text-sm"
          />
          <button
            onClick={handleSend}
            disabled={!message.trim() || sendMutation.isPending}
            className="w-10 h-10 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center shrink-0 transition-all duration-150 disabled:bg-slate-200 disabled:cursor-not-allowed shadow-sm"
            aria-label="Send message"
          >
            {sendMutation.isPending ? <Spinner size="sm" /> : <Send size={16} />}
          </button>
        </div>
      </div>
    </div>
  );
}
