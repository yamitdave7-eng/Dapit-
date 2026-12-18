'use client';

import React, { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { CommunityComment, CommunityPost, PublicMember } from '@/types';
import type { AccountProfile } from '@/types/auth';
import { ChevronDown, Heart, MessageSquare, Plus, Send } from 'lucide-react';

interface CommunityFeedProps {
  posts: CommunityPost[];
  profile: AccountProfile | null;
  people: PublicMember[];
  onOpenCreatePost: () => void;
  onPostLiked: (post: CommunityPost) => void;
}

export const CommunityFeed: React.FC<CommunityFeedProps> = ({
  posts,
  profile,
  people,
  onOpenCreatePost,
  onPostLiked,
}) => {
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [likingPost, setLikingPost] = useState<string | null>(null);
  const [openPost, setOpenPost] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, CommunityComment[]>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [loadingComments, setLoadingComments] = useState<string | null>(null);
  const [sendingComment, setSendingComment] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ postId: string; text: string } | null>(null);

  const getLiveProfile = (userId?: string) => {
    if (!userId) return null;
    if (profile?.id === userId) return profile;
    return people.find((person) => person.id === userId) || null;
  };
  const getAuthorName = (userId: string | undefined, fallback: string) => getLiveProfile(userId)?.display_name || fallback;
  const getAuthorRole = (userId: string | undefined, fallback: string) => getLiveProfile(userId)?.role || fallback;
  const getAuthorAvatar = (userId: string | undefined, fallback: string) => {
    const author = getLiveProfile(userId);
    return author ? author.avatar_url || '' : fallback;
  };

  const categories = ['All', 'Announcement', 'Collaboration', 'Local Recommendation', 'Question'];

  const filteredPosts =
    selectedCategory === 'All'
      ? posts
      : posts.filter((p) => p.category === selectedCategory);

  const handleLike = async (postId: string) => {
    if (likingPost) return;
    setLikingPost(postId);
    try {
      const res = await fetch(`/api/community/${postId}/like`, { method: 'POST' });
      const json = await res.json();
      if (json.success) {
        onPostLiked(json.data);
      } else if (res.status === 401) router.push('/login?next=/');
      else setNotice({ postId, text: json.error || 'Could not update like.' });
    } catch (err) {
      console.error('Error liking post:', err);
      setNotice({ postId, text: 'Could not connect. Please try again.' });
    } finally { setLikingPost(null); }
  };

  const toggleComments = async (postId: string) => {
    if (openPost === postId) { setOpenPost(null); return; }
    setOpenPost(postId);
    setNotice(null);
    if (comments[postId]) return;
    setLoadingComments(postId);
    try {
      const response = await fetch(`/api/community/${postId}/comments`);
      const result = await response.json();
      if (response.status === 401) { router.push('/login?next=/'); return; }
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not load replies.');
      setComments((items) => ({ ...items, [postId]: result.data }));
    } catch (caught) {
      setNotice({ postId, text: caught instanceof Error ? caught.message : 'Could not load replies.' });
    } finally { setLoadingComments(null); }
  };

  const sendComment = async (event: FormEvent<HTMLFormElement>, postId: string) => {
    event.preventDefault();
    const comment = (commentDrafts[postId] || '').trim();
    if (!comment || sendingComment) return;
    setSendingComment(postId); setNotice(null);
    try {
      const response = await fetch(`/api/community/${postId}/comments`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ comment }) });
      const result = await response.json();
      if (response.status === 401) { router.push('/login?next=/'); return; }
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not post your reply.');
      setComments((items) => ({ ...items, [postId]: [...(items[postId] || []), result.data] }));
      setCommentDrafts((items) => ({ ...items, [postId]: '' }));
      const currentPost = posts.find((post) => post.id === postId);
      if (currentPost) {
        onPostLiked({ ...currentPost, commentsCount: Math.max(currentPost.commentsCount + 1, (comments[postId]?.length || 0) + 1) });
      }
    } catch (caught) {
      setNotice({ postId, text: caught instanceof Error ? caught.message : 'Could not post your reply.' });
    } finally { setSendingComment(null); }
  };

  const categoryBadgeColors: Record<string, string> = {
    'Announcement': 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800',
    'Collaboration': 'bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 border-teal-300 dark:border-teal-800',
    'Local Recommendation': 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800',
    'Question': 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700',
  };

  return (
    <div className="space-y-6">
      {/* Category Filter and Post Trigger */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#fcfdfc] dark:bg-[#1b2720] p-4 rounded-2xl border border-[#e5ebe4] dark:border-white/10 shadow-2xs">
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              aria-pressed={selectedCategory === cat}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                selectedCategory === cat
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <button
          onClick={onOpenCreatePost}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-1.5 shadow-sm shadow-emerald-600/20 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Discussion</span>
        </button>
      </div>

      {/* Posts List */}
      <div className="space-y-4">
        {filteredPosts.map((post) => (
          <div
            key={post.id}
            className="ui-card bg-[#fcfdfc] dark:bg-[#1b2720] rounded-3xl border border-[#e5ebe4] dark:border-white/10 p-6 shadow-2xs hover:border-emerald-700/25 dark:hover:border-white/20 transition-all"
          >
            {/* Author info */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center space-x-3">
                {getAuthorAvatar(post.authorId, post.authorAvatar)
                  ? <img src={getAuthorAvatar(post.authorId, post.authorAvatar)} alt={getAuthorName(post.authorId, post.authorName)} className="w-10 h-10 rounded-full object-cover border border-emerald-100 dark:border-slate-700" />
                  : <span className="grid h-10 w-10 place-items-center rounded-full border border-emerald-100 bg-emerald-50 text-sm font-bold text-emerald-800 dark:border-slate-700 dark:bg-emerald-950 dark:text-emerald-200">{getAuthorName(post.authorId, post.authorName).charAt(0).toUpperCase()}</span>}
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-slate-900 dark:text-white text-sm">{getAuthorName(post.authorId, post.authorName)}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                        categoryBadgeColors[post.category] || 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {post.category}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{getAuthorRole(post.authorId, post.authorRole)} • {post.createdAt}</p>
                </div>
              </div>
            </div>

            {/* Post Title & Content */}
            <h4 className="mt-4 font-bold text-base text-slate-900 dark:text-white">{post.title}</h4>
            <p className="mt-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {post.content}
            </p>

            {/* Tags */}
            <div className="flex flex-wrap gap-1.5 mt-3">
              {post.tags.map((tag, i) => (
                <span
                  key={i}
                  className="text-[10px] text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800/60 px-2 py-0.5 rounded font-medium"
                >
                  #{tag}
                </span>
              ))}
            </div>

            {/* Reactions Footer */}
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center space-x-6 text-xs text-slate-500 dark:text-slate-400">
              <button
                onClick={() => void handleLike(post.id)}
                disabled={likingPost === post.id}
                className={`flex items-center space-x-1.5 font-semibold transition-colors ${
                  post.likedByMe
                    ? 'text-rose-600'
                    : 'text-slate-600 dark:text-slate-400 hover:text-rose-600'
                }`}
              >
                <Heart
                  className={`w-4 h-4 ${post.likedByMe ? 'fill-rose-500 text-rose-500' : ''}`}
                />
                <span>{post.likes} {post.likes === 1 ? 'Like' : 'Likes'}</span>
              </button>

              <button type="button" onClick={() => void toggleComments(post.id)} aria-expanded={openPost === post.id} className="flex items-center space-x-1.5 font-semibold text-slate-600 hover:text-emerald-700 dark:text-slate-400 dark:hover:text-emerald-300">
                <MessageSquare className="w-4 h-4" />
                <span>{comments[post.id]?.length ?? post.commentsCount} {((comments[post.id]?.length ?? post.commentsCount) === 1) ? 'Reply' : 'Replies'}</span>
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${openPost === post.id ? 'rotate-180' : ''}`} />
              </button>
            </div>
            {notice?.postId === post.id && <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-200">{notice.text}</p>}
            {openPost === post.id && <section className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800" aria-label={`Replies to ${post.title}`}>
              {loadingComments === post.id ? <p className="py-3 text-center text-sm text-slate-500">Loading replies…</p> : <>
                <div className="max-h-72 space-y-3 overflow-y-auto">
                  {(comments[post.id] || []).map((comment) => <article key={comment.id} className="flex gap-2.5">
                    {getAuthorAvatar(comment.userId, comment.avatarUrl)
                      ? <img src={getAuthorAvatar(comment.userId, comment.avatarUrl)} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
                      : <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100">{getAuthorName(comment.userId, comment.authorName).charAt(0).toUpperCase()}</span>}
                    <div className="min-w-0 flex-1 rounded-2xl bg-slate-50 px-3 py-2.5 dark:bg-[#142019]"><div className="flex items-center justify-between gap-2"><span className="truncate text-xs font-semibold">{getAuthorName(comment.userId, comment.authorName)}</span><time className="shrink-0 text-[10px] text-slate-400">{new Date(comment.createdAt).toLocaleDateString()}</time></div><p className="mt-1 whitespace-pre-wrap break-words text-xs leading-5 text-slate-700 dark:text-slate-300">{comment.body}</p></div>
                  </article>)}
                  {!comments[post.id]?.length && <p className="py-2 text-center text-xs text-slate-500">No replies yet. Start the conversation.</p>}
                </div>
                <form onSubmit={(event) => void sendComment(event, post.id)} className="mt-3 flex items-end gap-2">
                  <textarea value={commentDrafts[post.id] || ''} onChange={(event) => setCommentDrafts((drafts) => ({ ...drafts, [post.id]: event.target.value.slice(0, 1000) }))} rows={1} maxLength={1000} aria-label="Write a reply" placeholder="Write a thoughtful reply…" className="min-h-10 flex-1 resize-y rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 dark:border-slate-700 dark:bg-[#142019]" />
                  <button type="submit" disabled={!(commentDrafts[post.id] || '').trim() || sendingComment === post.id} aria-label="Send reply" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-700 text-white disabled:opacity-50"><Send className="h-4 w-4" /></button>
                </form>
                <p className="mt-1 text-right text-[10px] text-slate-400">{(commentDrafts[post.id] || '').length}/1,000</p>
              </>}
            </section>}
          </div>
        ))}
        {!filteredPosts.length && <div className="rounded-3xl border border-dashed border-emerald-900/20 bg-white px-6 py-12 text-center dark:border-white/15 dark:bg-[#1b2821]"><MessageSquare className="mx-auto h-8 w-8 text-emerald-700 dark:text-emerald-300" /><h3 className="mt-3 font-semibold">Nothing in this corner yet</h3><p className="mt-1 text-sm text-slate-500">Start a discussion and bring the community in.</p><button onClick={onOpenCreatePost} className="mt-4 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white">Start a discussion</button></div>}
      </div>
    </div>
  );
};
