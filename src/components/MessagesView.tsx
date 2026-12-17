'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import type { AccountProfile } from '@/types/auth';
import type { DirectMessage, MessageConversation, PublicMember } from '@/types';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCheck,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  Smile,
  ThumbsUp,
  UserPlus,
  UsersRound,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';

interface ChatMessage extends DirectMessage {
  clientStatus?: 'sending' | 'sent' | 'error';
}

const messageTime = (value: string) =>
  new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(value));
const conversationTime = (value: string) =>
  new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(value));

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
  if (sharedAudioCtx.state === 'suspended') void sharedAudioCtx.resume().catch(() => undefined);
  return sharedAudioCtx;
}

function playSendPop() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(760, ctx.currentTime + 0.05);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.07);
  } catch {
    /* Audio disabled or not supported */
  }
}

function playReceivePing() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.045, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  } catch {
    /* Audio disabled or not supported */
  }
}

const QUICK_EMOJIS = ['👍', '❤️', '😊', '🔥', '🙌', '👏', '☕', '✨'];

export function MessagesView({
  profile,
  people,
  onPeopleChange,
  startConversationWith,
  onSelectPeer,
}: {
  profile: AccountProfile | null;
  people: PublicMember[];
  onPeopleChange: (person: PublicMember) => void;
  startConversationWith?: string;
  onSelectPeer?: (peerId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [localActiveId, setLocalActiveId] = useState(startConversationWith || '');
  const activeId = onSelectPeer ? (startConversationWith || '') : localActiveId;
  const setActiveId = onSelectPeer ?? setLocalActiveId;
  const [conversations, setConversations] = useState<MessageConversation[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loadingThread, setLoadingThread] = useState(false);
  const [error, setError] = useState('');
  const [remoteTyping, setRemoteTyping] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const typingChannelRef = useRef<RealtimeChannel | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const typingActiveRef = useRef(false);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const profileId = profile?.id;

  useEffect(() => {
    const saved = localStorage.getItem('dapit_chat_sound');
    if (saved === null) return;
    const timer = window.setTimeout(() => setSoundEnabled(saved === 'true'), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      localStorage.setItem('dapit_chat_sound', String(next));
      return next;
    });
  };

  const loadConversations = useCallback(async (quiet = false) => {
    try {
      const response = await fetch('/api/messages');
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not load messages.');
      setConversations(result.data);
    } catch (caught) {
      if (!quiet) setError(caught instanceof Error ? caught.message : 'Could not load messages.');
    }
  }, []);

  const loadThread = useCallback(async (peerId: string, quiet = false) => {
    if (!peerId) return;
    if (!quiet) setLoadingThread(true);
    try {
      const response = await fetch(`/api/messages?with=${encodeURIComponent(peerId)}`);
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not load this conversation.');
      setMessages(result.data);
      setError('');
    } catch (caught) {
      if (!quiet) setError(caught instanceof Error ? caught.message : 'Could not load this conversation.');
    } finally {
      if (!quiet) setLoadingThread(false);
    }
  }, []);

  useEffect(() => {
    if (!profileId) return;
    const initialLoad = window.setTimeout(() => void loadConversations(), 0);
    const timer = window.setInterval(() => void loadConversations(true), 20000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(timer);
    };
  }, [profileId, loadConversations]);

  useEffect(() => {
    if (!activeId || !profileId) return;
    const initialLoad = window.setTimeout(() => void loadThread(activeId), 0);
    const fallback = window.setInterval(() => void loadThread(activeId, true), 20000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(fallback);
    };
  }, [activeId, profileId, loadThread]);

  // Realtime updates & incoming message alerts
  useEffect(() => {
    if (!profileId) return;
    let disposed = false;
    let channel: RealtimeChannel | null = null;
    let supabase: ReturnType<typeof createClient> | null = null;

    const connect = async () => {
      try {
        supabase = createClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session || disposed) return;
        await supabase.realtime.setAuth(session.access_token);
        if (disposed) return;
        channel = supabase
          .channel(`dapit-messages:${profileId}`)
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'direct_messages' }, (payload) => {
            const message = payload.new as DirectMessage;
            const peerId = message.sender_id === profileId ? message.recipient_id : message.sender_id;
            void loadConversations(true);
            if (activeId && peerId === activeId) {
              setMessages((items) => {
                if (items.some((item) => item.id === message.id)) return items;
                const pendingIndex = items.findIndex(
                  (item) =>
                    item.id.startsWith('temp-') &&
                    item.sender_id === message.sender_id &&
                    item.body === message.body
                );
                if (pendingIndex !== -1) {
                  const next = [...items];
                  next[pendingIndex] = { ...message, clientStatus: 'sent' };
                  return next;
                }
                return [...items, message];
              });
              if (message.recipient_id === profileId) {
                if (soundEnabled) playReceivePing();
                void loadThread(activeId, true);
              }
            }
          })
          .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'direct_messages' }, (payload) => {
            const message = payload.new as DirectMessage;
            const peerId = message.sender_id === profileId ? message.recipient_id : message.sender_id;
            void loadConversations(true);
            if (activeId && peerId === activeId)
              setMessages((items) =>
                items.map((item) => (item.id === message.id ? { ...item, read_at: message.read_at } : item))
              );
          })
          .subscribe((status) => setRealtimeConnected(status === 'SUBSCRIBED'));
      } catch {
        setRealtimeConnected(false);
      }
    };

    void connect();
    return () => {
      disposed = true;
      if (channel && supabase) void supabase.removeChannel(channel);
    };
  }, [profileId, activeId, loadConversations, loadThread, soundEnabled]);

  // Realtime typing presence
  useEffect(() => {
    if (!profileId || !activeId || activeId === profileId) return;
    let disposed = false;
    let channel: RealtimeChannel | null = null;
    let supabase: ReturnType<typeof createClient> | null = null;
    const [firstId, secondId] = [profileId, activeId].sort();

    const syncTyping = () => {
      if (!channel) return;
      const state = channel.presenceState<{ user_id?: string; typing?: boolean }>();
      setRemoteTyping(
        Object.values(state)
          .flat()
          .some((presence) => presence.user_id === activeId && presence.typing === true)
      );
    };

    const connect = async () => {
      try {
        supabase = createClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session || disposed) return;
        await supabase.realtime.setAuth(session.access_token);
        if (disposed) return;
        channel = supabase
          .channel(`dapit-dm:${firstId}:${secondId}`, { config: { private: true, presence: { key: profileId } } })
          .on('presence', { event: 'sync' }, syncTyping)
          .subscribe((status) => {
            if (status === 'SUBSCRIBED') void channel?.track({ user_id: profileId, typing: false });
          });
        typingChannelRef.current = channel;
      } catch {
        setRemoteTyping(false);
      }
    };

    void connect();
    return () => {
      disposed = true;
      if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
      typingActiveRef.current = false;
      if (typingChannelRef.current === channel) typingChannelRef.current = null;
      if (channel && supabase) void supabase.removeChannel(channel);
    };
  }, [profileId, activeId]);

  const activePerson =
    people.find((person) => person.id === activeId) ||
    conversations.find((item) => item.person.id === activeId)?.person;

  const filteredPeople = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return people.filter(
      (person) =>
        !needle ||
        `${person.display_name} ${person.role} ${person.location} ${person.bio}`.toLowerCase().includes(needle)
    );
  }, [people, query]);
  const isSearching = Boolean(query.trim());

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;
    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  }, [messages, remoteTyping]);

  function markTyping(typing: boolean) {
    if (!profile) return;
    typingActiveRef.current = typing;
    void typingChannelRef.current?.track({ user_id: profile.id, typing });
  }

  function updateDraft(value: string) {
    setDraft(value.slice(0, 2000));
    if (!typingChannelRef.current || !profile) return;
    if (!typingActiveRef.current) markTyping(true);
    if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      typingTimerRef.current = null;
      markTyping(false);
    }, 1400);
  }

  // Messenger-grade zero-delay optimistic message dispatch
  const sendImmediate = async (textToSend: string) => {
    const body = textToSend.trim();
    if (!body || !activeId || !profile) return;

    markTyping(false);
    if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = null;

    if (soundEnabled) playSendPop();

    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimisticMessage: ChatMessage = {
      id: tempId,
      sender_id: profile.id,
      recipient_id: activeId,
      body,
      created_at: new Date().toISOString(),
      read_at: null,
      clientStatus: 'sending',
    };

    setMessages((prev) => [...prev, optimisticMessage]);
    setDraft('');
    setShowEmojiPicker(false);
    setError('');

    // Smooth auto scroll to bottom inside the chat pane only
    requestAnimationFrame(() => {
      const container = messagesContainerRef.current;
      if (container) container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    });

    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientId: activeId, message: body }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not send message.');

      setMessages((prev) => {
        const alreadySynced = prev.some((msg) => msg.id === result.data.id);
        if (alreadySynced) return prev.filter((msg) => msg.id !== tempId);
        return prev.map((msg) => (msg.id === tempId ? { ...result.data, clientStatus: 'sent' } : msg));
      });
      void loadConversations(true);
    } catch (caught) {
      setMessages((prev) =>
        prev.map((msg) => (msg.id === tempId ? { ...msg, clientStatus: 'error' } : msg))
      );
      setError(caught instanceof Error ? caught.message : 'Could not send message.');
    }
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendImmediate(draft);
  };

  const retryMessage = async (failedMsg: ChatMessage) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === failedMsg.id ? { ...m, clientStatus: 'sending' } : m))
    );
    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientId: activeId, message: failedMsg.body }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not send message.');
      setMessages((prev) =>
        prev.map((m) => (m.id === failedMsg.id ? { ...result.data, clientStatus: 'sent' } : m))
      );
      void loadConversations(true);
    } catch {
      setMessages((prev) =>
        prev.map((m) => (m.id === failedMsg.id ? { ...m, clientStatus: 'error' } : m))
      );
    }
  };

  async function updateFriend(person: PublicMember) {
    const action =
      person.friendStatus === 'incoming'
        ? 'accept'
        : person.friendStatus === 'pending' || person.friendStatus === 'accepted'
        ? 'remove'
        : undefined;
    try {
      const response = await fetch(`/api/people/${person.id}/friends`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action ? { action } : {}),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not update friend request.');
      onPeopleChange({ ...person, friendStatus: result.data.status });
      setError('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not update friend request.');
    }
  }

  // Messenger grouping helper: checks if adjacent messages are from the same person within 3 mins
  const isGroupedWithPrev = (curr: ChatMessage, prev: ChatMessage | undefined) => {
    if (!prev) return false;
    if (prev.sender_id !== curr.sender_id) return false;
    const diff = Math.abs(new Date(curr.created_at).getTime() - new Date(prev.created_at).getTime());
    return diff < 3 * 60 * 1000;
  };

  const isGroupedWithNext = (curr: ChatMessage, next: ChatMessage | undefined) => {
    if (!next) return false;
    if (next.sender_id !== curr.sender_id) return false;
    const diff = Math.abs(new Date(next.created_at).getTime() - new Date(curr.created_at).getTime());
    return diff < 3 * 60 * 1000;
  };

  if (!profile)
    return (
      <section className="grid min-h-[420px] place-items-center rounded-3xl border border-emerald-900/10 bg-white p-8 text-center shadow-xs dark:bg-[#1b2821]">
        <div className="max-w-sm">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#edf5ee] text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
            <MessageCircle className="h-7 w-7" />
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">Your DAPIT inbox</h1>
          <p className="mt-2 text-sm text-slate-500">Sign in to message people, find members, and send friend requests.</p>
          <Link
            href="/login?next=/"
            className="mt-5 inline-flex rounded-xl bg-[#17613f] px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#104d32]"
          >
            Sign in
          </Link>
        </div>
      </section>
    );

  return (
    <section className="w-full min-w-0 max-w-full overflow-hidden rounded-[26px] border border-emerald-900/10 bg-white shadow-sm dark:border-white/10 dark:bg-[#1b2821]">
      <header className="border-b border-slate-100/80 px-5 py-3.5 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#edf5ee] text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              <MessageCircle className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-lg font-bold leading-tight">Messages</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">Realtime chat with DAPIT members</p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundEnabled ? 'Mute message sounds' : 'Enable message sounds'}
            title={soundEnabled ? 'Sound is on (click to mute)' : 'Sound is muted (click to enable)'}
            className="flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-[#142019] dark:text-slate-300 dark:hover:bg-[#18261e]"
          >
            {soundEnabled ? (
              <>
                <Volume2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="hidden sm:inline">Sound on</span>
              </>
            ) : (
              <>
                <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                <span className="hidden sm:inline">Muted</span>
              </>
            )}
          </button>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="mx-4 mt-3 flex items-center gap-2 rounded-xl bg-rose-50 px-4 py-2 text-xs font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid min-h-[600px] w-full min-w-0 lg:grid-cols-[330px_minmax(0,1fr)]">
        {/* Left Conversations Sidebar */}
        <aside
          className={`${
            activeId ? 'hidden lg:flex' : 'flex'
          } min-h-0 min-w-0 flex-col border-b border-slate-100 dark:border-slate-800 lg:border-b-0 lg:border-r`}
        >
          <div className="p-3.5">
            <label className="relative block">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Find people by name or skill"
                aria-label="Find DAPIT members"
                className="site-search w-full rounded-2xl border py-2 pl-9 pr-3 text-xs outline-none focus:ring-2 focus:ring-emerald-700/10"
              />
            </label>
            <p className="mt-3 px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {isSearching ? 'Search results' : 'Recent chats'}
            </p>
          </div>

          <div className="max-h-[500px] flex-1 space-y-0.5 overflow-y-auto px-2 pb-3 lg:max-h-none">
            {!isSearching &&
              conversations.map((conversation) => {
                const isSelected = activeId === conversation.person.id;
                return (
                  <button
                    key={conversation.person.id}
                    onClick={() => setActiveId(conversation.person.id)}
                    className={`flex w-full items-center gap-3 rounded-2xl p-2.5 text-left transition ${
                      isSelected
                        ? 'bg-[#edf5ee] font-medium text-emerald-950 dark:bg-[#14261d] dark:text-emerald-100'
                        : 'hover:bg-slate-50 dark:hover:bg-[#1f2e26]'
                    }`}
                  >
                    <div className="relative">
                      <MemberAvatar person={conversation.person} />
                      <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500 dark:border-[#1b2821]" />
                    </div>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-1">
                        <span className="truncate text-sm font-semibold">{conversation.person.display_name}</span>
                        <span className="shrink-0 text-[10px] text-slate-400">
                          {conversationTime(conversation.lastMessage.created_at)}
                        </span>
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-slate-500 dark:text-slate-400">
                        {conversation.lastMessage.sender_id === profile.id ? 'You: ' : ''}
                        {conversation.lastMessage.body}
                      </span>
                    </span>
                    {conversation.unreadCount > 0 && (
                      <span className="grid h-5 min-w-5 place-items-center rounded-full bg-emerald-700 px-1.5 text-[10px] font-bold text-white shadow-xs">
                        {conversation.unreadCount}
                      </span>
                    )}
                  </button>
                );
              })}

            {isSearching &&
              filteredPeople.map((person) => (
                <div
                  key={person.id}
                  className={`flex items-center gap-2 rounded-2xl p-2.5 ${
                    activeId === person.id ? 'bg-[#edf5ee] dark:bg-[#14261d]' : 'hover:bg-slate-50 dark:hover:bg-[#1f2e26]'
                  }`}
                >
                  <button
                    onClick={() => setActiveId(person.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <MemberAvatar person={person} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{person.display_name}</span>
                      <span className="block truncate text-xs capitalize text-slate-500 dark:text-slate-400">
                        {person.role.replaceAll('_', ' ')}
                        {person.location ? ` · ${person.location}` : ''}
                      </span>
                    </span>
                  </button>
                  <button
                    onClick={() => void updateFriend(person)}
                    title={
                      person.friendStatus === 'incoming'
                        ? 'Accept friend request'
                        : person.friendStatus === 'pending'
                        ? 'Cancel friend request'
                        : person.friendStatus === 'accepted'
                        ? 'Remove friend'
                        : 'Add friend'
                    }
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl border text-xs transition ${
                      person.friendStatus === 'accepted'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-[#18261e]'
                    }`}
                  >
                    {person.friendStatus === 'accepted' ? (
                      <Check className="h-4 w-4" />
                    ) : person.friendStatus === 'incoming' ? (
                      <Check className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <UserPlus className="h-4 w-4" />
                    )}
                  </button>
                </div>
              ))}

            {isSearching && !filteredPeople.length && (
              <p className="px-4 py-8 text-center text-xs text-slate-500">No members match “{query.trim()}”.</p>
            )}

            {!people.length && (
              <div className="px-4 py-8 text-center text-xs text-slate-500">
                <UsersRound className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                No members found yet.
              </div>
            )}

            {!isSearching && conversations.length === 0 && people.length > 0 && (
              <p className="px-4 py-6 text-center text-xs text-slate-500">
                Search or select a member above to start chatting.
              </p>
            )}
          </div>
        </aside>

        {/* Right Active Conversation View */}
        <div
          className={`${
            activeId ? 'flex' : 'hidden lg:flex'
          } min-h-[460px] min-w-0 max-w-full flex-col overflow-hidden lg:min-h-0`}
        >
          {activePerson ? (
            <>
              {/* Chat Thread Header */}
              <header className="flex min-w-0 items-center gap-3 border-b border-slate-100/90 bg-white/70 px-4 py-3 backdrop-blur-md dark:border-slate-800 dark:bg-[#1b2821]/70">
                <button
                  type="button"
                  onClick={() => setActiveId('')}
                  aria-label="Back to conversations"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10 lg:hidden"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="relative">
                  <MemberAvatar person={activePerson} large />
                  <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 dark:border-[#1b2821]" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                    {activePerson.display_name}
                  </h2>
                  <p className="truncate text-[11px] capitalize text-slate-500 dark:text-slate-400">
                    {activePerson.role.replaceAll('_', ' ')}
                    {activePerson.location ? ` · ${activePerson.location}` : ''}
                  </p>
                </div>
                <div className="ml-auto flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        realtimeConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'
                      }`}
                    />
                    <span>{realtimeConnected ? 'Live' : 'Connecting'}</span>
                  </span>
                </div>
              </header>

              {/* Chat Messages Stream */}
              <div
                ref={messagesContainerRef}
                className="flex min-h-0 w-full min-w-0 flex-1 flex-col overflow-y-auto overflow-x-hidden bg-[#f7f9f7] p-3 dark:bg-[#131d17] sm:p-5"
                aria-live="polite"
              >
                {loadingThread && !messages.length && (
                  <p className="m-auto text-xs text-slate-400 animate-pulse">Loading conversation…</p>
                )}

                {!loadingThread && !messages.length && (
                  <div className="m-auto max-w-xs text-center">
                    <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#edf5ee] text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      <MessageCircle className="h-6 w-6" />
                    </span>
                    <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
                      Say hello to {activePerson.display_name}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Send a message or a quick thumbs up to start the conversation.
                    </p>
                    <button
                      type="button"
                      onClick={() => void sendImmediate('👋 Hello!')}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-emerald-800 shadow-xs ring-1 ring-emerald-900/10 hover:bg-emerald-50 dark:bg-[#1b2821] dark:text-emerald-300 dark:ring-white/10"
                    >
                      👋 Say Hello
                    </button>
                  </div>
                )}

                <div className="flex flex-col space-y-1">
                  {messages.map((message, index) => {
                    const mine = message.sender_id === profile.id;
                    const prev = messages[index - 1];
                    const next = messages[index + 1];
                    const groupedPrev = isGroupedWithPrev(message, prev);
                    const groupedNext = isGroupedWithNext(message, next);

                    // Rounding logic resembling Messenger / iMessage
                    const cornerStyles = mine
                      ? `${groupedPrev ? 'rounded-tr-md' : 'rounded-tr-[22px]'} ${
                          groupedNext ? 'rounded-br-md' : 'rounded-br-[4px]'
                        } rounded-l-[22px]`
                      : `${groupedPrev ? 'rounded-tl-md' : 'rounded-tl-[22px]'} ${
                          groupedNext ? 'rounded-bl-md' : 'rounded-bl-[4px]'
                        } rounded-r-[22px]`;

                    return (
                      <div
                        key={message.id}
                        className={`flex min-w-0 max-w-full items-end gap-2 animate-message-pop ${
                          mine ? 'justify-end' : 'justify-start'
                        } ${groupedPrev ? 'mt-0.5' : 'mt-2.5'}`}
                      >
                        {/* Peer Avatar only on the last message in a grouped sequence */}
                        {!mine && (
                          <div className="w-7 shrink-0">
                            {!groupedNext ? (
                              <MemberAvatar person={activePerson} size="sm" />
                            ) : (
                              <div className="w-7" />
                            )}
                          </div>
                        )}

                        <div className="flex max-w-[82%] sm:max-w-[72%] flex-col">
                          <div
                            className={`min-w-0 overflow-hidden px-4 py-2 text-[14px] leading-relaxed [overflow-wrap:anywhere] ${cornerStyles} ${
                              mine
                                ? 'bg-gradient-to-br from-[#1d8255] via-[#18784d] to-[#126440] text-white shadow-[0_3px_10px_-2px_rgba(18,100,64,0.28)]'
                                : 'border border-emerald-900/[0.04] bg-[#edf2ee] text-slate-900 shadow-xs dark:border-white/5 dark:bg-[#1f2f25] dark:text-[#edf4ef]'
                            }`}
                          >
                            <p className="whitespace-pre-wrap">{message.body}</p>
                          </div>

                          {/* Delivery info & Read status */}
                          {(!groupedNext || message.clientStatus === 'error') && (
                            <div
                              className={`mt-1 flex items-center gap-1 text-[10px] ${
                                mine ? 'justify-end text-slate-400 dark:text-slate-500' : 'justify-start pl-1 text-slate-400'
                              }`}
                            >
                              <span>{messageTime(message.created_at)}</span>
                              {mine && (
                                <>
                                  {message.clientStatus === 'sending' && (
                                    <span className="text-emerald-600 dark:text-emerald-400">· Sending…</span>
                                  )}
                                  {message.clientStatus === 'error' && (
                                    <button
                                      type="button"
                                      onClick={() => void retryMessage(message)}
                                      className="inline-flex items-center gap-0.5 text-rose-500 hover:underline"
                                    >
                                      <RefreshCw className="h-2.5 w-2.5" /> Failed · Retry
                                    </button>
                                  )}
                                  {message.clientStatus !== 'sending' && message.clientStatus !== 'error' && (
                                    <>
                                      {message.read_at ? (
                                        <span className="inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-300 font-medium">
                                          · <CheckCheck className="h-3 w-3" /> Read
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-0.5">
                                          · <Check className="h-2.5 w-2.5" /> Sent
                                        </span>
                                      )}
                                    </>
                                  )}
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Messenger-style Animated Typing Wave */}
                {remoteTyping && (
                  <div className="flex items-end gap-2 self-start mt-2 animate-message-pop">
                    <MemberAvatar person={activePerson} size="sm" />
                    <div className="flex items-center gap-1.5 rounded-[18px] rounded-bl-[4px] bg-[#edf2ee] px-4 py-2.5 shadow-xs dark:bg-[#1f2f25]">
                      <span className="h-2 w-2 rounded-full bg-emerald-600/80 animate-typing-dot-1" />
                      <span className="h-2 w-2 rounded-full bg-emerald-600/80 animate-typing-dot-2" />
                      <span className="h-2 w-2 rounded-full bg-emerald-600/80 animate-typing-dot-3" />
                    </div>
                  </div>
                )}
              </div>

              {/* Quick Reactions Bar Popover */}
              {showEmojiPicker && (
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-white px-4 py-2 shadow-inner dark:border-slate-800 dark:bg-[#1b2821]">
                  <span className="text-[11px] font-semibold text-slate-400">Quick reaction:</span>
                  {QUICK_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => void sendImmediate(emoji)}
                      className="grid h-8 w-8 place-items-center rounded-xl text-base transition hover:scale-125 hover:bg-slate-100 active:scale-95 dark:hover:bg-white/10"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}

              {/* Chat Input Bar */}
              <form
                onSubmit={handleFormSubmit}
                className="flex w-full min-w-0 items-end gap-2 border-t border-slate-100/80 bg-white p-3 dark:border-slate-800 dark:bg-[#1b2821] sm:p-3.5"
              >
                <button
                  type="button"
                  onClick={() => setShowEmojiPicker((prev) => !prev)}
                  title="Emoji & quick reactions"
                  aria-label="Toggle quick reactions"
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl transition ${
                    showEmojiPicker
                      ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10 dark:hover:text-slate-200'
                  }`}
                >
                  <Smile className="h-5 w-5" />
                </button>

                <textarea
                  ref={textareaRef}
                  value={draft}
                  onChange={(event) => updateDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      void sendImmediate(draft);
                    }
                  }}
                  rows={1}
                  maxLength={2000}
                  placeholder={`Message ${activePerson.display_name}…`}
                  aria-label="Write a message"
                  className="max-h-32 min-h-10 min-w-0 flex-1 resize-y rounded-2xl border border-slate-200/90 bg-[#fbfdfb] px-3.5 py-2.5 text-sm !text-[#15241b] caret-emerald-800 opacity-100 outline-none placeholder:text-slate-500 focus:border-emerald-700/60 focus:bg-white focus:ring-4 focus:ring-emerald-700/10 dark:border-slate-700 dark:bg-[#142019] dark:!text-[#f8fafc] dark:caret-emerald-300 dark:placeholder:text-slate-400"
                  style={{ color: 'var(--foreground)', WebkitTextFillColor: 'var(--foreground)', caretColor: 'var(--accent-green)', opacity: 1 }}
                />

                {draft.trim() ? (
                  <button
                    type="submit"
                    aria-label="Send message"
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#17613f] to-[#114b31] px-4 text-xs font-bold text-white shadow-sm transition hover:opacity-95 active:scale-95"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Send</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void sendImmediate('👍')}
                    aria-label="Send thumbs up"
                    title="Send a quick thumbs up"
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-emerald-700 transition hover:bg-emerald-50 active:scale-90 dark:text-emerald-400 dark:hover:bg-white/10"
                  >
                    <ThumbsUp className="h-5 w-5 fill-emerald-600 text-emerald-600 dark:fill-emerald-400 dark:text-emerald-400" />
                  </button>
                )}
              </form>
            </>
          ) : (
            <div className="grid flex-1 place-items-center p-8 text-center">
              <div>
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#edf5ee] text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  <MessageCircle className="h-7 w-7" />
                </span>
                <h2 className="mt-4 text-lg font-bold">Your conversations start here</h2>
                <p className="mt-1 max-w-xs text-xs text-slate-500">
                  Pick a recent chat on the left or search for a DAPIT member to connect.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function MemberAvatar({
  person,
  large = false,
  size = 'md',
}: {
  person: PublicMember;
  large?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dimension = large || size === 'lg' ? 'h-10 w-10' : size === 'sm' ? 'h-7 w-7 text-xs' : 'h-9 w-9 text-xs';
  return person.avatar_url ? (
    <img src={person.avatar_url} alt="" className={`${dimension} shrink-0 rounded-full object-cover shadow-2xs`} />
  ) : (
    <span
      className={`${dimension} grid shrink-0 place-items-center rounded-full bg-[#edf5ee] font-bold text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-100 shadow-2xs`}
    >
      {person.display_name.charAt(0).toUpperCase()}
    </span>
  );
}
