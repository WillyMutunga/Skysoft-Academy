import React from 'react';
import { Link } from 'react-router-dom';
import { Award, BookOpen, CheckCircle2, Clock, ArrowRight } from 'lucide-react';

export default function CourseCard({ course }) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card transition-all duration-200 hover:-translate-y-1 hover:border-[#0033CC]/40 hover:shadow-lg">
      {/* Optional Uploaded Course Cover Thumbnail */}
      {course.thumbnail_url && (
        <div className="h-44 w-full overflow-hidden border-b border-slate-100 bg-slate-100">
          <img
            src={course.thumbnail_url}
            alt={course.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </div>
      )}

      {/* Top Royal Blue Institutional Accent Bar */}
      <div className="relative bg-gradient-to-r from-[#0033CC] to-[#0A369D] px-5 py-4 text-white">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-md bg-white/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
            {course.track}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#D32F2F] px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
            <Clock className="h-3 w-3" />
            {course.duration_label}
          </span>
        </div>
        <div className="mt-3 flex items-center justify-between text-xs text-blue-100">
          <span className="font-mono font-semibold">{course.code}</span>
          <span className="inline-flex items-center gap-1 font-semibold text-[#FACC15]">
            <Award className="h-3.5 w-3.5" />
            Certificate Included
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-lg font-extrabold leading-snug text-[#0B1F51] group-hover:text-[#0033CC]">
          <Link to={`/courses/${course.slug}`}>{course.title}</Link>
        </h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">
          {course.short_description}
        </p>

        {/* Key Highlights */}
        <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#EAB308]" />
            <span>
              <strong>{course.module_count || course.modules?.length || 2} Modules</strong> &bull;{' '}
              {course.lesson_count || 4}+ Practical Lessons &amp; Quizzes
            </span>
          </div>
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 shrink-0 text-[#0033CC]" />
            <span className="truncate">
              Modes: {(course.study_modes || ['Day', 'Evening', 'Weekend']).slice(0, 3).join(', ')}
            </span>
          </div>
        </div>

        {/* Price & Action Footer */}
        <div className="mt-5 flex items-end justify-between border-t border-slate-100 pt-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Tuition Fee
            </div>
            <div className="font-display text-xl font-extrabold text-[#0B1F51]">
              KES {Number(course.fee_kes).toLocaleString()}
            </div>
          </div>
          <Link
            to={`/courses/${course.slug}`}
            className="btn-crimson px-4 py-2 text-xs font-bold uppercase tracking-wider"
          >
            View &amp; Enroll
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
