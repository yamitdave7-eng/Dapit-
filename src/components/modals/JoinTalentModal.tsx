'use client';

import React, { useState } from 'react';
import { TalentProfile } from '@/types';
import { X, Users } from 'lucide-react';

interface JoinTalentModalProps {
  onClose: () => void;
  onSuccess: (talent: TalentProfile) => void;
}

export const JoinTalentModal: React.FC<JoinTalentModalProps> = ({
  onClose,
  onSuccess,
}) => {
  const [title, setTitle] = useState('');
  const [universityOrOrg, setUniversityOrOrg] = useState('');
  const [bio, setBio] = useState('');
  const [skills, setSkills] = useState('Customer Service, Communication, Teamwork');
  const [lookingFor, setLookingFor] = useState('Part-time, Retail, Internship');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/talent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          universityOrOrg,
          bio,
          skills: skills.split(',').map((s) => s.trim()).filter(Boolean),
          lookingFor: lookingFor.split(',').map((l) => l.trim()).filter(Boolean),
          portfolioUrl,
          isAvailable: true,
        }),
      });

      const json = await res.json();
      if (json.success) {
        onSuccess(json.data);
        onClose();
      } else {
        setError(json.error || 'Failed to join talent network');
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
            <Users className="w-5 h-5 text-emerald-200" />
            <div>
              <h2 className="text-lg font-bold text-white">Join DAPIT Talent Network</h2>
              <p className="text-xs text-emerald-100">Showcase your skills to local businesses and potential clients</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close talent form"
            className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto text-[#1b2a22] dark:text-white">
          <p className="rounded-xl bg-[#eef5ee] px-3 py-2 text-xs text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
            Your account display name and contact details are linked automatically so interested clients can message you directly.
          </p>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Professional Headline / Role *</label>
            <input
              type="text"
              required
              maxLength={120}
              placeholder="e.g. Barista & Customer Service Specialist | Available Weekends"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c17] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">School / Organization</label>
              <input
                type="text"
                placeholder="e.g. City University or Freelance"
                value={universityOrOrg}
                onChange={(e) => setUniversityOrOrg(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c17] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Portfolio / LinkedIn Link</label>
              <input
                type="url"
                placeholder="https://linkedin.com/in/..."
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c17] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Brief Bio</label>
            <textarea
              rows={2}
              placeholder="Briefly describe your strengths, reliability, and what you enjoy doing..."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c17] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Skills (comma separated)</label>
            <input
              type="text"
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c17] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Roles You Are Looking For (comma separated)</label>
            <input
              type="text"
              value={lookingFor}
              onChange={(e) => setLookingFor(e.target.value)}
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
              {loading ? 'Publishing…' : 'Create Public Talent Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
