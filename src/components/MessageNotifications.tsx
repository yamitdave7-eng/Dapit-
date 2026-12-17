'use client';

import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { MessageCircle, X } from 'lucide-react';
import type { AccountProfile } from '@/types/auth';
import type { DirectMessage, PublicMember } from '@/types';
import { createClient } from '@/lib/supabase/client';

function playIncomingNotificationSound() {
  try {
    if (localStorage.getItem('dapit_chat_sound') === 'false') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  } catch {
    /* Audio disabled or not supported */
  }
}

interface MessageNotificationsProps {
  profile: AccountProfile | null;
  people: PublicMember[];
  onUnreadCountChange: Dispatch<SetStateAction<number>>;
  onOpenMessage: (senderId: string) => void;
}

export function MessageNotifications({ profile, people, onUnreadCountChange, onOpenMessage }: MessageNotificationsProps) {
  const [incoming, setIncoming] = useState<DirectMessage | null>(null);
  const profileId = profile?.id;

  useEffect(() => {
    if (!profileId) {
      onUnreadCountChange(0);
      return;
    }

    let disposed = false;
    let channel: ReturnType<ReturnType<typeof createClient>['channel']> | null = null;
    let supabase: ReturnType<typeof createClient> | null = null;

    const refreshUnread = async () => {
      try {
        const response = await fetch('/api/messages');
        const result = await response.json();
        if (!response.ok || !result.success || disposed) return;
        const total = (result.data as { unreadCount: number }[]).reduce((sum, item) => sum + item.unreadCount, 0);
        onUnreadCountChange(total);
      } catch {
        /* Realtime will retry on the next update; messages remain available in the inbox. */
      }
    };

    const connect = async () => {
      try {
        supabase = createClient();
        const { data: { session } } = await supabase.auth.getSession();
        if (!session || disposed) return;
        await supabase.realtime.setAuth(session.access_token);
        await refreshUnread();
        if (disposed) return;

        channel = supabase.channel(`dapit-notifications:${profileId}`)
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'direct_messages', filter: `recipient_id=eq.${profileId}` }, (payload) => {
            const message = payload.new as DirectMessage;
            if (message.recipient_id !== profileId || message.sender_id === profileId) return;
            playIncomingNotificationSound();
            setIncoming(message);
            onUnreadCountChange((count) => count + 1);
          })
          .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'direct_messages', filter: `recipient_id=eq.${profileId}` }, () => {
            void refreshUnread();
          })
          .subscribe();
      } catch {
        /* The inbox's periodic refresh remains as a fallback. */
      }
    };

    void connect();
    const fallback = window.setInterval(() => { void refreshUnread(); }, 20000);
    return () => {
      disposed = true;
      window.clearInterval(fallback);
      if (channel && supabase) void supabase.removeChannel(channel);
    };
  }, [profileId, onUnreadCountChange]);

  useEffect(() => {
    if (!incoming) return;
    const timer = window.setTimeout(() => setIncoming(null), 8000);
    return () => window.clearTimeout(timer);
  }, [incoming]);

  if (!incoming) return null;
  const sender = people.find((person) => person.id === incoming.sender_id);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-4 top-20 z-[70] flex w-[min(23rem,calc(100vw-2rem))] items-start gap-3 rounded-[24px] border border-emerald-900/10 bg-white/95 p-4 shadow-[0_12px_32px_-12px_rgba(20,60,40,0.25)] backdrop-blur-md animate-message-pop dark:border-white/10 dark:bg-[#1b2821]/95"
    >
      {sender?.avatar_url ? (
        <img src={sender.avatar_url} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover shadow-2xs" />
      ) : (
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[#edf5ee] text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          <MessageCircle className="h-5 w-5" />
        </span>
      )}
      <button
        type="button"
        onClick={() => {
          onOpenMessage(incoming.sender_id);
          setIncoming(null);
        }}
        className="min-w-0 flex-1 text-left"
      >
        <span className="block text-xs font-bold text-slate-900 dark:text-white">
          {sender?.display_name || 'DAPIT Member'}
        </span>
        <span className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {incoming.body}
        </span>
        <span className="mt-2 inline-flex items-center text-[11px] font-semibold text-emerald-700 hover:underline dark:text-emerald-300">
          Reply now →
        </span>
      </button>
      <button
        type="button"
        onClick={() => setIncoming(null)}
        aria-label="Dismiss notification"
        className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10 dark:hover:text-slate-200"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
