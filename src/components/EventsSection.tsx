'use client';

import React, { useState } from 'react';
import { Event, EventAttendee } from '@/types';
import {
  Calendar,
  Clock,
  MapPin,
  CheckCircle2,
  Ticket,
  Search,
  Building2,
  ChevronDown,
  CircleCheck,
  LoaderCircle,
  UserRoundCheck,
  Trash2,
} from 'lucide-react';

interface EventsSectionProps {
  events: Event[];
  userId: string;
  onRsvp: (event: Event) => void;
  onSelectBusiness: (businessId: string) => void;
  onOpenHostEvent: () => void;
  onDeleteEvent: (event: Event) => Promise<void>;
}

export const EventsSection: React.FC<EventsSectionProps> = ({
  events,
  userId,
  onRsvp,
  onSelectBusiness,
  onOpenHostEvent,
  onDeleteEvent,
}) => {
  const [selectedFilter, setSelectedFilter] = useState<string>('All');
  const [search, setSearch] = useState<string>('');
  const [attendeeEventId, setAttendeeEventId] = useState<string | null>(null);
  const [attendeesByEvent, setAttendeesByEvent] = useState<Record<string, EventAttendee[]>>({});
  const [loadingAttendees, setLoadingAttendees] = useState<string | null>(null);
  const [updatingAttendee, setUpdatingAttendee] = useState<string | null>(null);
  const [attendeeMessage, setAttendeeMessage] = useState<{ eventId: string; text: string } | null>(null);
  const [removeMessage, setRemoveMessage] = useState<{ eventId: string; text: string } | null>(null);
  const [deletingEventId, setDeletingEventId] = useState<string | null>(null);

  const removeEvent = async (event: Event) => {
    if (!window.confirm(`Remove “${event.title}”? This will also remove its RSVPs and check-in records.`)) return;
    setDeletingEventId(event.id);
    setRemoveMessage(null);
    try {
      await onDeleteEvent(event);
    } catch (error) {
      setRemoveMessage({ eventId: event.id, text: error instanceof Error ? error.message : 'Could not remove this event.' });
    } finally { setDeletingEventId(null); }
  };

  const toggleAttendeeList = async (eventId: string) => {
    if (attendeeEventId === eventId) { setAttendeeEventId(null); return; }
    setAttendeeEventId(eventId);
    setAttendeeMessage(null);
    setLoadingAttendees(eventId);
    try {
      const response = await fetch(`/api/events/${eventId}/attendees`);
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not load registrations.');
      setAttendeesByEvent((items) => ({ ...items, [eventId]: result.data.attendees }));
    } catch (error) {
      setAttendeeMessage({ eventId, text: error instanceof Error ? error.message : 'Could not load registrations.' });
    } finally { setLoadingAttendees(null); }
  };

  const setAttendeeCheckIn = async (eventId: string, attendee: EventAttendee) => {
    const key = `${eventId}:${attendee.userId}`;
    setUpdatingAttendee(key);
    setAttendeeMessage(null);
    try {
      const response = await fetch(`/api/events/${eventId}/attendees`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: attendee.userId, checkedIn: !attendee.checkedInAt }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not update check-in.');
      setAttendeesByEvent((items) => ({
        ...items,
        [eventId]: (items[eventId] || []).map((item) => item.userId === attendee.userId
          ? { ...item, checkedInAt: result.data.checkedIn ? new Date().toISOString() : null }
          : item),
      }));
    } catch (error) {
      setAttendeeMessage({ eventId, text: error instanceof Error ? error.message : 'Could not update check-in.' });
    } finally { setUpdatingAttendee(null); }
  };

  const filterOptions = [
    'All',
    'Workshop',
    'Networking',
    'Free Admission',
    'Social & Meetup',
    'Arts & Culture',
  ];

  const filtered = events.filter((e) => {
    const matchFree = selectedFilter === 'Free Admission' ? e.price.toLowerCase().includes('free') : true;
    const matchCat =
      selectedFilter === 'All' || selectedFilter === 'Free Admission'
        ? true
        : e.category === selectedFilter;
    const matchSearch =
      !search ||
      e.title.toLowerCase().includes(search.toLowerCase()) ||
      e.businessName.toLowerCase().includes(search.toLowerCase()) ||
      e.description.toLowerCase().includes(search.toLowerCase()) ||
      e.location.toLowerCase().includes(search.toLowerCase());

    return matchFree && matchCat && matchSearch;
  });

  return (
    <div className="space-y-4">
      {/* Editorial Header Banner (Cozy Apple/LinkedIn Style) */}
      <div className="bg-white dark:bg-[#20262e] rounded-2xl border border-[#e8e6df] dark:border-[#2e3742] p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300 text-[11px] font-bold border border-teal-200/80 dark:border-teal-800/60">
              <Calendar className="w-3.5 h-3.5" />
              <span>Community Workshops & Meetups</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Local Happenings & Masterclasses
            </h2>
            <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
              Hands-on latte art, startup mixers, pottery throwing, and bike clinics hosted by neighborhood businesses.
            </p>
          </div>

          <button
            onClick={onOpenHostEvent}
            className="px-4 py-2 bg-[#057642] hover:bg-[#046237] text-white font-bold text-xs rounded-xl shadow-xs transition-all shrink-0 active:scale-95"
          >
            + Host Community Event
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-[#20262e] rounded-2xl p-4 border border-[#e8e6df] dark:border-[#2e3742] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events, workshops, or host venues..."
            className="site-search w-full pl-9 pr-4 py-1.5 text-xs rounded-lg border focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {filterOptions.map((opt) => (
            <button
              key={opt}
              onClick={() => setSelectedFilter(opt)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                selectedFilter === opt
                  ? 'bg-[#057642] text-white shadow-xs'
                  : 'bg-[#f4f2ee] dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      {/* Events List */}
      {filtered.length === 0 ? (
        <div className="p-10 text-center bg-white dark:bg-[#20262e] rounded-2xl border border-[#e8e6df] dark:border-[#2e3742]">
          <Calendar className="w-10 h-10 text-slate-400 mx-auto mb-2" />
          <h3 className="font-bold text-slate-700 dark:text-slate-200 text-sm">No events found</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Try switching your filter or search term.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((evt) => {
            const isAttending = evt.attendees.includes(userId);
            const defaultRsvpDeadline = Date.parse(`${evt.date}T23:59:59`);
            const rsvpDeadline = evt.rsvpDeadlineAt ? Date.parse(evt.rsvpDeadlineAt) : defaultRsvpDeadline;
            const rsvpIsClosed = rsvpDeadline <= Date.now();
            const dateObj = new Date(evt.date);
            const monthStr = dateObj.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
            const dayStr = dateObj.toLocaleDateString('en-US', { day: '2-digit' });

            return (
              <div
                key={evt.id}
                className="ui-card bg-white dark:bg-[#20262e] rounded-2xl border border-[#e8e6df] dark:border-[#2e3742] p-5 shadow-xs hover:border-[#057642] transition-all flex flex-col gap-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start space-x-4">
                  {/* Calendar Date Block */}
                  <div className="bg-[#f4f2ee] dark:bg-slate-800 rounded-xl p-2.5 text-center min-w-13 border border-[#e8e6df] dark:border-[#2e3742] shrink-0">
                    <span className="block text-[10px] font-black text-[#057642] dark:text-emerald-400 tracking-wider">
                      {monthStr || 'OCT'}
                    </span>
                    <span className="block text-lg font-black text-slate-900 dark:text-white leading-none mt-0.5">
                      {dayStr || '25'}
                    </span>
                  </div>

                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="text-[10px] font-bold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950 px-2 py-0.5 rounded">
                        {evt.category}
                      </span>
                      <span className="text-xs text-slate-400 font-medium">
                        {evt.time}
                      </span>
                    </div>

                    <h3 className="font-bold text-base text-slate-900 dark:text-white mt-1 hover:text-[#057642] transition-colors">
                      {evt.title}
                    </h3>

                    <div className="flex items-center space-x-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
                      <span>Hosted by:</span>
                      <button
                        onClick={() => onSelectBusiness(evt.businessId)}
                        className="font-bold text-slate-800 dark:text-slate-200 hover:underline hover:text-[#057642]"
                      >
                        {evt.businessName}
                      </button>
                      <span>•</span>
                      <span>{evt.location}</span>
                    </div>
                    <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">RSVP {rsvpIsClosed ? 'closed' : 'open until'} {new Date(rsvpDeadline).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>

                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 line-clamp-2 leading-relaxed">
                      {evt.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end space-x-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#f0eee6] dark:border-[#2e3742]">
                  <div className="text-right">
                    <span className="block text-xs font-bold text-slate-900 dark:text-white">
                      {evt.price}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {evt.rsvpCount} attending
                    </span>
                  </div>

                  <button
                    onClick={() => onRsvp(evt)}
                    disabled={rsvpIsClosed && !isAttending}
                    className={`px-4 py-2 rounded-full text-xs font-bold transition-all shadow-xs ${
                      isAttending
                        ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300'
                        : rsvpIsClosed ? 'cursor-not-allowed bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500' : 'bg-[#057642] hover:bg-[#046237] text-white'
                    }`}
                  >
                    {isAttending ? 'Attending ✓' : rsvpIsClosed ? 'RSVP closed' : 'RSVP Free'}
                  </button>
                </div>
                </div>
                {evt.isOrganizer && <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-700">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Your event</p>
                  <button type="button" disabled={deletingEventId === evt.id} onClick={() => void removeEvent(evt)} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900/60 dark:text-rose-300 dark:hover:bg-rose-950/30">
                    {deletingEventId === evt.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                    Remove event
                  </button>
                  {removeMessage?.eventId === evt.id && <p role="alert" className="w-full rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{removeMessage.text}</p>}
                </div>}
                {evt.isOrganizer && <section className="border-t border-slate-100 pt-3 dark:border-slate-700">
                  <button type="button" onClick={() => void toggleAttendeeList(evt.id)} aria-expanded={attendeeEventId === evt.id} className="inline-flex items-center gap-2 rounded-xl border border-emerald-800/15 px-3 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50 dark:border-emerald-300/20 dark:text-emerald-200 dark:hover:bg-white/[0.06]">
                    <UserRoundCheck className="h-4 w-4" />
                    Manage attendees
                    {attendeeEventId === evt.id ? <ChevronDown className="h-3.5 w-3.5 rotate-180" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>
                  {attendeeEventId === evt.id && <div className="mt-3 rounded-2xl bg-slate-50 p-4 dark:bg-white/[0.035]">
                    {loadingAttendees === evt.id ? <p className="flex items-center gap-2 py-3 text-sm text-slate-500"><LoaderCircle className="h-4 w-4 animate-spin" /> Loading registrations…</p> : <>
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div><h4 className="text-sm font-semibold">Registered attendees</h4><p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Mark each registered member when they arrive.</p></div>
                        <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-[#202624] dark:text-slate-200">{(attendeesByEvent[evt.id] || []).filter((attendee) => attendee.checkedInAt).length} of {(attendeesByEvent[evt.id] || []).length} checked in</span>
                      </div>
                      {attendeeMessage?.eventId === evt.id && <p role="alert" className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{attendeeMessage.text}</p>}
                      {attendeesByEvent[evt.id]?.length ? <ul className="divide-y divide-slate-200 dark:divide-slate-700">
                        {attendeesByEvent[evt.id].map((attendee) => <li key={attendee.userId} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                          <div className="flex min-w-0 items-center gap-2.5">
                            {attendee.avatarUrl ? <img src={attendee.avatarUrl} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" /> : <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">{attendee.displayName.charAt(0).toUpperCase()}</span>}
                            <span className="min-w-0"><span className="block truncate text-sm font-semibold">{attendee.displayName}</span><span className="block text-[11px] capitalize text-slate-500 dark:text-slate-400">{attendee.role}</span></span>
                          </div>
                          <button type="button" disabled={updatingAttendee === `${evt.id}:${attendee.userId}`} onClick={() => void setAttendeeCheckIn(evt.id, attendee)} className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold disabled:opacity-50 ${attendee.checkedInAt ? 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-900/60' : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-[#202624] dark:text-slate-200 dark:hover:bg-white/10'}`}>
                            {updatingAttendee === `${evt.id}:${attendee.userId}` ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <CircleCheck className="h-3.5 w-3.5" />}
                            {attendee.checkedInAt ? 'Checked in' : 'Mark attended'}
                          </button>
                        </li>)}
                      </ul> : <p className="rounded-xl border border-dashed border-slate-300 px-3 py-5 text-center text-sm text-slate-500 dark:border-slate-600 dark:text-slate-400">No one has registered yet.</p>}
                    </>}
                  </div>}
                </section>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
