import { useEffect, useRef, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { Search, MessageSquare } from 'lucide-react';
import { get } from '../lib/api';
import type { OtherChatListItem } from '../types';
import { Spinner } from '../components/ui/Spinner';
import { ErrorState, EmptyState } from '../components/ui/States';
import { OtherChatThread } from '../components/chat/OtherChatThread';

const POLL_MS = 10_000;
const PAGE_SIZE = 50;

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

export function WhatsAppOthersPage() {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const chatsQuery = useInfiniteQuery({
    queryKey: ['other-chats', { search }],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(pageParam),
      });
      if (search) params.set('search', search);
      return get<OtherChatListItem[]>(`/api/inbox/others?${params}`);
    },
    getNextPageParam: (lastPage, _pages, lastOffset) => {
      if (lastPage.length < PAGE_SIZE) return undefined;
      return lastOffset + lastPage.length;
    },
    refetchInterval: POLL_MS,
  });

  const chats = chatsQuery.data?.pages.flat() ?? [];
  const selected = chats.find((chat) => chat.id === selectedId);
  const hasNextPage = Boolean(chatsQuery.hasNextPage);
  const isFetchingNextPage = chatsQuery.isFetchingNextPage;
  const fetchNextPage = chatsQuery.fetchNextPage;

  useEffect(() => {
    const root = scrollerRef.current;
    const sentinel = sentinelRef.current;
    if (!root || !sentinel || !hasNextPage) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !isFetchingNextPage) {
          void fetchNextPage();
        }
      },
      { root, rootMargin: '240px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, chats.length]);

  return (
    <div className="flex h-screen overflow-hidden bg-slate-100">
      <div className="w-[35%] min-w-[320px] max-w-[420px] h-full min-h-0 shrink-0 flex flex-col border-r border-slate-200 bg-white shadow-soft">
        <div className="px-3 py-2.5 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-base font-bold text-slate-900 tracking-tight">WhatsApp - Others</h2>
            <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
              Wati Connected
            </span>
          </div>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              placeholder="Search contacts or chats…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-8 py-1.5 text-xs rounded-full bg-white border-slate-200 focus:border-indigo-500 shadow-sm"
            />
          </div>
        </div>

        <div ref={scrollerRef} className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100">
          {chatsQuery.isLoading ? (
            <div className="flex justify-center py-12"><Spinner size="md" /></div>
          ) : chatsQuery.error ? (
            <ErrorState message={(chatsQuery.error as Error).message} onRetry={chatsQuery.refetch} />
          ) : chats.length === 0 ? (
            <EmptyState
              title="No other chats"
              description="Inbound messages from numbers that are not leads will appear here."
            />
          ) : (
            chats.map((conv) => {
              const isSelected = selectedId === conv.id;
              return (
                <button
                  key={conv.id}
                  onClick={() => setSelectedId(conv.id)}
                  className={`w-full flex items-center gap-3.5 px-4 py-3.5 text-left transition-all duration-150 relative ${
                    isSelected
                      ? 'bg-indigo-50/70 border-l-4 border-indigo-600'
                      : 'hover:bg-slate-50 border-l-4 border-transparent'
                  }`}
                >
                  <div className={`w-11 h-11 rounded-full flex items-center justify-center text-xs font-bold shrink-0 shadow-sm ${
                    conv.unread
                      ? 'bg-emerald-500 text-white'
                      : 'bg-slate-100 text-slate-700 border border-slate-200'
                  }`}>
                    {getInitials(conv.display_name || conv.phone)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center mb-0.5 gap-2">
                      <span className={`text-sm truncate min-w-0 ${conv.unread ? 'font-bold text-slate-900' : 'font-semibold text-slate-800'}`}>
                        {conv.display_name || conv.phone}
                      </span>
                    </div>
                    <div className="flex justify-between items-baseline gap-2">
                      <p className="text-[11px] font-mono text-slate-400 truncate">{conv.phone}</p>
                      <span className="text-[11px] text-slate-400 shrink-0 font-medium">
                        {formatDistanceToNow(new Date(conv.last_activity_at), { addSuffix: false })}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 truncate leading-relaxed">
                      {conv.last_message_preview}
                    </p>
                  </div>
                  {conv.unread && (
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0 shadow-sm" />
                  )}
                </button>
              );
            })
          )}
          <div ref={sentinelRef} className="h-8 flex items-center justify-center">
            {isFetchingNextPage ? <Spinner size="sm" /> : null}
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col min-w-0 bg-[#E5DDD5]/20 relative">
        {!selectedId ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 select-none bg-white">
            <div className="w-20 h-20 rounded-full bg-emerald-50 flex items-center justify-center mb-4 text-emerald-600 shadow-md border border-emerald-100">
              <MessageSquare size={36} />
            </div>
            <h2 className="text-lg font-bold text-slate-900 mb-1">WhatsApp - Others</h2>
            <p className="text-xs text-slate-500 max-w-sm leading-relaxed">
              Select a conversation to read messages from numbers that are not saved as leads, and send a manual reply.
            </p>
          </div>
        ) : (
          <OtherChatThread chatId={selectedId} chat={selected} />
        )}
      </div>
    </div>
  );
}
