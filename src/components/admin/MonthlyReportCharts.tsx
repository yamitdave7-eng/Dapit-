'use client';

import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export type MonthlyAnalytics = {
  month: string;
  users: number;
  businesses: number;
  posts: number;
  applications: number;
  signIns: number;
  likes: number;
  follows: number;
};

const growthSeries = [
  { key: 'users', label: 'New members', color: '#16834f' },
  { key: 'businesses', label: 'Business listings', color: '#378bd4' },
  { key: 'posts', label: 'Community posts', color: '#e3a62f' },
  { key: 'applications', label: 'Applications', color: '#8b62c7' },
] as const;
const engagementSeries = [
  { key: 'signIns', label: 'Sign-ins', color: '#16834f' },
  { key: 'likes', label: 'Likes', color: '#df6b54' },
  { key: 'follows', label: 'Follows', color: '#378bd4' },
] as const;
const chartLabel = (month: string, includeYear: boolean) => new Date(`${month}-01T12:00:00Z`).toLocaleDateString(undefined, { month: 'short', ...(includeYear ? { year: '2-digit' as const } : {}) });

function Legend({ series }: { series: readonly { label: string; color: string }[] }) {
  return <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-300">{series.map((item) => <span key={item.label} className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: item.color }} />{item.label}</span>)}</div>;
}

function Panel({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <article className="rounded-2xl border border-[#e4e9e4] bg-white p-5 dark:border-[#304238] dark:bg-[#1b2821]"><div><h3 className="font-semibold">{title}</h3><p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{description}</p></div>{children}</article>;
}

export function MonthlyReportCharts({ months }: { months: MonthlyAnalytics[] }) {
  const [range, setRange] = useState<6 | 12>(12);
  const rows = useMemo(() => months.slice(-range), [months, range]);
  const plot = { left: 48, right: 884, top: 20, bottom: 244 };
  const plotWidth = plot.right - plot.left;
  const plotHeight = plot.bottom - plot.top;
  const monthWidth = plotWidth / Math.max(rows.length, 1);
  const growthMax = Math.max(1, ...rows.flatMap((row) => growthSeries.map(({ key }) => row[key])));
  const engagementMax = Math.max(1, ...rows.flatMap((row) => engagementSeries.map(({ key }) => row[key])));
  const growthBarWidth = Math.min(13, monthWidth / (growthSeries.length + 1));

  return <section className="space-y-4" aria-labelledby="monthly-reports-title">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="monthly-reports-title" className="text-xl font-semibold">Monthly reports</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Track marketplace growth and engagement month by month.</p></div><label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Report range<select value={range} onChange={(event) => setRange(Number(event.target.value) as 6 | 12)} className="ml-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-[#142019]"><option value={12}>Last 12 months</option><option value={6}>Last 6 months</option></select></label></header>
    {!rows.length ? <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">Monthly reports will appear when activity is recorded.</p> : <>
      <Panel title="Marketplace growth" description="New accounts, business listings, community posts, and job applications created each month.">
        <div className="mt-5 overflow-x-auto"><svg role="img" aria-label="Monthly marketplace growth grouped bar chart" viewBox="0 0 900 285" className="h-auto min-w-[680px] w-full">
          {[0, 0.5, 1].map((fraction) => { const y = plot.bottom - fraction * plotHeight; return <g key={fraction}><line x1={plot.left} y1={y} x2={plot.right} y2={y} className="stroke-slate-200 dark:stroke-slate-700" strokeDasharray={fraction === 0 ? undefined : '4 5'} /><text x={plot.left - 8} y={y + 4} textAnchor="end" className="fill-slate-500 text-[10px]">{Math.round(growthMax * fraction)}</text></g>; })}
          {rows.map((row, monthIndex) => <g key={row.month}>{growthSeries.map((series, seriesIndex) => { const value = row[series.key]; const height = value / growthMax * plotHeight; const groupStart = plot.left + monthIndex * monthWidth; const groupOffset = (monthWidth - growthSeries.length * growthBarWidth) / 2; const x = groupStart + groupOffset + seriesIndex * growthBarWidth; return <rect key={series.key} x={x} y={plot.bottom - height} width={Math.max(growthBarWidth - 2, 2)} height={Math.max(height, value ? 2 : 0)} rx="2" fill={series.color}><title>{`${chartLabel(row.month, true)} · ${series.label}: ${value}`}</title></rect>; })}<text x={plot.left + monthIndex * monthWidth + monthWidth / 2} y="266" textAnchor="middle" className="fill-slate-500 text-[10px]">{chartLabel(row.month, rows.length <= 6)}</text></g>)}
        </svg></div><Legend series={growthSeries} />
      </Panel>
      <Panel title="Monthly engagement" description="Successful sign-ins, community likes, and new follows. Values are monthly totals.">
        <div className="mt-5 overflow-x-auto"><svg role="img" aria-label="Monthly engagement line chart" viewBox="0 0 900 285" className="h-auto min-w-[680px] w-full">
          {[0, 0.5, 1].map((fraction) => { const y = plot.bottom - fraction * plotHeight; return <g key={fraction}><line x1={plot.left} y1={y} x2={plot.right} y2={y} className="stroke-slate-200 dark:stroke-slate-700" strokeDasharray={fraction === 0 ? undefined : '4 5'} /><text x={plot.left - 8} y={y + 4} textAnchor="end" className="fill-slate-500 text-[10px]">{Math.round(engagementMax * fraction)}</text></g>; })}
          {engagementSeries.map((series) => { const points = rows.map((row, index) => `${plot.left + index * monthWidth + monthWidth / 2},${plot.bottom - row[series.key] / engagementMax * plotHeight}`).join(' '); return <g key={series.key}><polyline points={points} fill="none" stroke={series.color} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />{rows.map((row, index) => { const cx = plot.left + index * monthWidth + monthWidth / 2; const cy = plot.bottom - row[series.key] / engagementMax * plotHeight; return <circle key={row.month} cx={cx} cy={cy} r="4" fill={series.color} stroke="white" strokeWidth="2"><title>{`${chartLabel(row.month, true)} · ${series.label}: ${row[series.key]}`}</title></circle>; })}</g>; })}
          {rows.map((row, index) => <text key={row.month} x={plot.left + index * monthWidth + monthWidth / 2} y="266" textAnchor="middle" className="fill-slate-500 text-[10px]">{chartLabel(row.month, rows.length <= 6)}</text>)}
        </svg></div><Legend series={engagementSeries} />
      </Panel>
    </>}
  </section>;
}
