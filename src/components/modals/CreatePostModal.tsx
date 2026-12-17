'use client';

import React, { useState } from 'react';
import { CommunityPost } from '@/types';
import type { AccountProfile } from '@/types/auth';
import { X, MessageSquare } from 'lucide-react';

interface CreatePostModalProps {
  profile: AccountProfile;
  onClose: () => void;
  onSuccess: (post: CommunityPost) => void;
}

export const CreatePostModal: React.FC<CreatePostModalProps> = ({
  profile,
  onClose,
  onSuccess,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CommunityPost['category']>('Announcement');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('Community, LocalNews');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/community', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          content,
          category,
          tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
        }),
      });

      const json = await res.json();
      if (json.success) {
        onSuccess(json.data);
        onClose();
      } else {
        setError(json.error || 'Failed to publish post');
      }
    } catch (err) {
      console.error(err);
      setError('Could not connect. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0d1712]/60 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-lg bg-[#fcfdfc] dark:bg-[#1b2720] rounded-3xl shadow-2xl overflow-hidden my-8 border border-[#e5ebe4] dark:border-white/10 transition-colors">
        <div className="p-6 bg-[#1d6b47] text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <MessageSquare className="w-5 h-5" />
            <div>
              <h2 className="text-lg font-bold text-white">Share a Community Update</h2>
              <p className="text-xs text-emerald-100">Post announcements, questions, or collaboration invites</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close discussion form"
            className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-[#1b2a22] dark:text-white">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Posting as</label>
            <input
              type="text"
              required
              value={profile.display_name}
              readOnly
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#131c17] text-slate-900 dark:text-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as CommunityPost['category'])}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c17] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            >
              <option value="Announcement">Announcement</option>
              <option value="Collaboration">Collaboration / Study Group</option>
              <option value="Local Recommendation">Local Recommendation</option>
              <option value="Question">Community Question</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Topic / Title *</label>
            <input
              type="text"
              required
              maxLength={140}
              placeholder="e.g. Weekend meetup at Artisan Roastery"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c17] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Content *</label>
            <textarea
              rows={4}
              required
              maxLength={5000}
              placeholder="Share details, questions, or invitations with your community..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c17] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Tags (comma separated)</label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c17] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-200">
              {error}
            </p>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#1d6b47] hover:bg-[#155538] text-white text-xs font-bold rounded-xl transition-all shadow-sm disabled:opacity-50"
            >
              {loading ? 'Posting…' : 'Share with Community'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
