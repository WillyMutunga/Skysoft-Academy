import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Filter, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { api } from '../services/api';
import { TRACKS } from '../data/seedFallback';
import CourseCard from '../components/CourseCard';

export default function CoursesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [track, setTrack] = useState(searchParams.get('track') || 'All');
  const [maxWeeks, setMaxWeeks] = useState(searchParams.get('max_weeks') || '');
  const [maxFee, setMaxFee] = useState(searchParams.get('max_fee') || '');

  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const filters = {
      q: query.trim() || undefined,
      track: track !== 'All' ? track : undefined,
      max_weeks: maxWeeks || undefined,
      max_fee: maxFee || undefined,
    };

    const nextParams = new URLSearchParams();
    if (filters.q) nextParams.set('q', filters.q);
    if (filters.track) nextParams.set('track', filters.track);
    if (filters.max_weeks) nextParams.set('max_weeks', filters.max_weeks);
    if (filters.max_fee) nextParams.set('max_fee', filters.max_fee);
    setSearchParams(nextParams, { replace: true });

    api
      .getCourses(filters)
      .then((res) => setCourses(res.courses || []))
      .finally(() => setLoading(false));
  }, [query, track, maxWeeks, maxFee]);

  const resetFilters = () => {
    setQuery('');
    setTrack('All');
    setMaxWeeks('');
    setMaxFee('');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16">
      {/* Royal Blue Catalog Header */}
      <section className="bg-[#0033CC] py-12 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#FACC15] px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#0B1F51]">
            SkySoft Academy Short-Course Catalog
          </div>
          <h1 className="mt-3 font-display text-3xl font-extrabold uppercase tracking-tight sm:text-4xl">
            Practical Technology &amp; Innovation Courses
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-blue-100 sm:text-base">
            Filter by specialization track, duration (4–8 weeks), or tuition fee in KES. Every course includes hands-on projects, module quizzes, and an official verified Certificate of Competence.
          </p>
        </div>
      </section>

      {/* Filter Toolbar */}
      <section className="mx-auto -mt-6 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            {/* Search Input */}
            <div className="md:col-span-4">
              <label className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-[#0B1F51]">
                Search Courses
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g. M-Pesa, React, Python, Linux..."
                  className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm text-[#0B1F51] focus:border-[#0033CC] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* Track Filter */}
            <div className="md:col-span-3">
              <label className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-[#0B1F51]">
                Specialization Track
              </label>
              <select
                value={track}
                onChange={(e) => setTrack(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-sm font-medium text-[#0B1F51] focus:border-[#0033CC] focus:bg-white focus:outline-none"
              >
                <option value="All">All 6 Tracks</option>
                {TRACKS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            {/* Duration Filter */}
            <div className="md:col-span-2">
              <label className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-[#0B1F51]">
                Duration
              </label>
              <select
                value={maxWeeks}
                onChange={(e) => setMaxWeeks(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-sm font-medium text-[#0B1F51] focus:border-[#0033CC] focus:bg-white focus:outline-none"
              >
                <option value="">Any (4–8 Weeks)</option>
                <option value="4">Up to 4 Weeks</option>
                <option value="6">Up to 6 Weeks</option>
                <option value="8">Up to 8 Weeks</option>
              </select>
            </div>

            {/* Fee Filter */}
            <div className="md:col-span-2">
              <label className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-[#0B1F51]">
                Max Fee (KES)
              </label>
              <select
                value={maxFee}
                onChange={(e) => setMaxFee(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-sm font-medium text-[#0B1F51] focus:border-[#0033CC] focus:bg-white focus:outline-none"
              >
                <option value="">Any Budget</option>
                <option value="12500">Up to KES 12,500</option>
                <option value="16000">Up to KES 16,000</option>
                <option value="19000">Up to KES 19,000</option>
                <option value="25000">Up to KES 25,000</option>
              </select>
            </div>

            {/* Reset Button */}
            <div className="flex items-end md:col-span-1">
              <button
                type="button"
                onClick={resetFilters}
                title="Reset Filters"
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-[#0B1F51] hover:border-[#D32F2F] hover:text-[#D32F2F]"
              >
                <RotateCcw className="h-4 w-4" />
                <span className="md:hidden">Reset</span>
              </button>
            </div>
          </div>

          {/* Track Pills */}
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500">
              <SlidersHorizontal className="h-3.5 w-3.5" /> Quick Filter:
            </span>
            {['All', ...TRACKS].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTrack(t)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                  track === t
                    ? 'bg-[#0033CC] text-white'
                    : 'bg-[#F8FAFC] text-[#0B1F51] ring-1 ring-slate-200 hover:bg-[#EBF0FF] hover:text-[#0033CC]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Results Meta */}
        <div className="mt-8 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1F51]">
            <Filter className="h-4 w-4 text-[#0033CC]" />
            Showing <span className="font-extrabold text-[#0033CC]">{courses.length}</span>{' '}
            accredited short course{courses.length === 1 ? '' : 's'}
          </div>
        </div>

        {/* Course Grid */}
        {loading ? (
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            ))}
          </div>
        ) : courses.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
            <h3 className="font-display text-lg font-extrabold text-[#0B1F51]">
              No matching short courses found
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Try broadening your track, duration, or KES fee filter.
            </p>
            <button type="button" onClick={resetFilters} className="btn-royal mt-5 text-sm">
              Show All 6 SkySoft Courses
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
