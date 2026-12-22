import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock,
  Compass,
  GraduationCap,
  Play,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { VideoTutorialPlayer } from "@/components/onboarding/VideoTutorialPlayer";
import { VisualGuideCard } from "@/components/onboarding/VisualGuideCard";
import { Card } from "@/components/ui/Card";
import { useOnboarding } from "@/context/OnboardingContext";
import {
  ACADEMY_CATEGORIES,
  ACADEMY_TUTORIALS,
  type AcademyTutorial,
} from "@/data/academyData";

export function AcademyPage() {
  const { slug } = useParams<{ slug?: string }>();
  const navigate = useNavigate();
  const { startTour, setLastAcademySlug, progress } = useOnboarding();

  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");

  const activeTutorial: AcademyTutorial | null = useMemo(() => {
    if (!slug) return null;
    return ACADEMY_TUTORIALS.find((t) => t.slug === slug) ?? null;
  }, [slug]);

  useEffect(() => {
    if (activeTutorial) {
      void setLastAcademySlug(activeTutorial.slug);
    }
  }, [activeTutorial, setLastAcademySlug]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ACADEMY_TUTORIALS.filter((t) => {
      const catMatch =
        selectedCategory === "All" || t.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.summary.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.sections.some(
          (s) =>
            s.heading.toLowerCase().includes(q) ||
            s.body.toLowerCase().includes(q)
        )
      );
    });
  }, [query, selectedCategory]);

  const activeIndex = activeTutorial
    ? ACADEMY_TUTORIALS.findIndex((t) => t.slug === activeTutorial.slug)
    : -1;
  const prevTutorial =
    activeIndex > 0 ? ACADEMY_TUTORIALS[activeIndex - 1] : null;
  const nextTutorial =
    activeIndex >= 0 && activeIndex < ACADEMY_TUTORIALS.length - 1
      ? ACADEMY_TUTORIALS[activeIndex + 1]
      : null;

  const relatedTutorials = useMemo(() => {
    if (!activeTutorial) return [];
    return ACADEMY_TUTORIALS.filter(
      (t) => t.slug !== activeTutorial.slug
    ).slice(0, 3);
  }, [activeTutorial]);

  if (activeTutorial) {
    return (
      <div className="space-y-6">
        <div
          data-tour="academy-header"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <Link
              to="/app/academy"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-emerald-400/40 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Academy Home
            </Link>
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              {activeTutorial.category}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeTutorial.tourId && (
              <button
                type="button"
                onClick={() => startTour(activeTutorial.tourId!, false)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#0f766e]/25 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/15"
              >
                <Compass className="h-3.5 w-3.5" />
                Start Module Tour
              </button>
            )}
            <Link
              to={activeTutorial.routeToModule}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B981] px-3.5 py-1.5 text-xs font-semibold text-[#032218] hover:bg-[#34D399]"
            >
              Open Module
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <Card className="space-y-6 p-6 sm:p-8">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full border border-[#0f766e]/25 bg-emerald-500/15 px-2.5 py-0.5 font-semibold text-emerald-200">
                {activeTutorial.difficulty}
              </span>
              <span className="inline-flex items-center gap-1 text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                {activeTutorial.readingTime} read
              </span>
            </div>
            <h1 className="mt-3 text-2xl font-bold text-white sm:text-3xl">
              {activeTutorial.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              {activeTutorial.summary}
            </p>
          </div>

          <VisualGuideCard guide={activeTutorial.visualGuide} />

          <div className="space-y-6 border-t border-white/10 pt-6">
            {activeTutorial.sections.map((section, idx) => (
              <section key={section.heading} className="space-y-2">
                <h2 className="text-base font-semibold text-white">
                  {idx + 1}. {section.heading}
                </h2>
                <p className="text-sm leading-relaxed text-slate-300">
                  {section.body}
                </p>
                {section.bullets && (
                  <ul className="list-disc space-y-1 pl-5 text-xs text-slate-400 sm:text-sm">
                    {section.bullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          <VideoTutorialPlayer video={activeTutorial.video} />

          {/* Prev / Next Navigation */}
          <div className="grid grid-cols-1 gap-3 border-t border-white/10 pt-5 sm:grid-cols-2">
            {prevTutorial ? (
              <Link
                to={`/app/academy/${prevTutorial.slug}`}
                className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.055] p-4 hover:border-emerald-400/40"
              >
                <ArrowLeft className="h-4 w-4 shrink-0 text-emerald-400" />
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-400">Previous Guide</p>
                  <p className="truncate text-xs font-semibold text-white">
                    {prevTutorial.title}
                  </p>
                </div>
              </Link>
            ) : (
              <div />
            )}
            {nextTutorial && (
              <Link
                to={`/app/academy/${nextTutorial.slug}`}
                className="flex items-center justify-end gap-3 rounded-xl border border-white/10 bg-white/[0.055] p-4 text-right hover:border-emerald-400/40"
              >
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-400">Next Guide</p>
                  <p className="truncate text-xs font-semibold text-white">
                    {nextTutorial.title}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-emerald-400" />
              </Link>
            )}
          </div>
        </Card>

        {/* Related Tutorials */}
        <div>
          <h2 className="text-sm font-semibold text-white">
            Related Academy Guides
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-3">
            {relatedTutorials.map((rel) => (
              <Link
                key={rel.slug}
                to={`/app/academy/${rel.slug}`}
                className="rounded-xl border border-white/10 bg-white/[0.04] p-4 hover:border-emerald-400/40"
              >
                <span className="text-[11px] font-semibold text-emerald-400">
                  {rel.category}
                </span>
                <h3 className="mt-1 text-sm font-semibold text-white">
                  {rel.title}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                  {rel.summary}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Academy Header & Search */}
      <Card data-tour="academy-header" className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200">
              <GraduationCap className="h-3.5 w-3.5" />
              NEXORA Academy &amp; Help Center
            </div>
            <h1 className="mt-3 text-2xl font-bold text-white sm:text-3xl">
              Master Every Data Engineering &amp; Analytics Workflow
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Explore step-by-step tutorials, labeled UI guides, interactive
              product tours, and module walkthroughs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => startTour("app-overview", false)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#032218] transition-colors hover:bg-[#34D399]"
            >
              <Play className="h-3.5 w-3.5" />
              Start app tour
            </button>
            <button
              type="button"
              onClick={() => startTour("data-workflow", false)}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.055] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-white/[0.1]"
            >
              Workflow tour
            </button>
          </div>
        </div>

        <div className="relative mt-6 max-w-xl">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            aria-label="Search Academy tutorials"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tutorials (e.g., dataset, cleaning, quality, pipeline, ML)..."
            className="h-10 w-full rounded-full border border-white/15 bg-white/[0.055] pl-10 pr-10 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {progress?.last_academy_slug && (
          <div className="mt-4 flex items-center gap-2 text-xs text-slate-300">
            <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
            <span>Continue where you left off:</span>
            <button
              type="button"
              onClick={() =>
                navigate(`/app/academy/${progress.last_academy_slug}`)
              }
              className="font-semibold text-emerald-400 hover:underline"
            >
              Resume last guide →
            </button>
          </div>
        )}
      </Card>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {["All", ...ACADEMY_CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              selectedCategory === cat
                ? "bg-[#10B981] font-semibold text-[#032218]"
                : "border border-white/10 bg-white/[0.04] text-slate-300 hover:border-emerald-400/40 hover:text-white"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Tutorial Grid */}
      {filtered.length === 0 ? (
        <Card className="py-10 text-center space-y-3">
          <BookOpen className="mx-auto h-8 w-8 text-slate-400" />
          <p className="text-sm font-medium text-white">
            No tutorials match &quot;{query}&quot;.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setSelectedCategory("All");
            }}
            className="rounded-[10px] border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-medium text-emerald-200 transition-colors hover:bg-white/[0.12]"
          >
            Clear filters
          </button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((tut) => (
            <Link
              key={tut.slug}
              to={`/app/academy/${tut.slug}`}
              className="nexora-glass group flex flex-col justify-between rounded-2xl p-5 transition-colors hover:bg-white/[0.06]"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-emerald-400">
                    {tut.category}
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/[0.055] px-2 py-0.5 text-slate-300">
                    {tut.difficulty}
                  </span>
                </div>
                <h2 className="mt-2.5 text-base font-semibold text-white group-hover:text-emerald-200">
                  {tut.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  {tut.summary}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {tut.readingTime}
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-emerald-400">
                  Open Guide
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
