import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Menu,
  Search,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { DOC_ARTICLES } from "@/data/docsData";
import { LandingLayout } from "@/layouts/LandingLayout";
import { ConnectedStepsProcess } from "@/components/ui/connected-steps-process";
import { ScrollReveal } from "@/components/ui/ScrollReveal";
import { SlitRiseText } from "@/components/ui/SlitRiseText";

export function DocsPage() {
  const { slug } = useParams<{ slug?: string }>();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsedCats, setCollapsedCats] = useState<Record<string, boolean>>({});

  const filteredArticles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return DOC_ARTICLES;
    return DOC_ARTICLES.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.sections.some(
          (s) =>
            s.heading.toLowerCase().includes(q) ||
            s.body.toLowerCase().includes(q) ||
            s.bullets?.some((b) => b.toLowerCase().includes(q))
        )
    );
  }, [query]);

  const activeIndex = Math.max(
    0,
    DOC_ARTICLES.findIndex((a) => a.slug === (slug || DOC_ARTICLES[0].slug))
  );
  const activeArticle = DOC_ARTICLES[activeIndex] || DOC_ARTICLES[0];

  useEffect(() => {
    if (!activeArticle) return;
    setCollapsedCats((prev) =>
      prev[activeArticle.category]
        ? { ...prev, [activeArticle.category]: false }
        : prev
    );
  }, [activeArticle]);
  const prevArticle = activeIndex > 0 ? DOC_ARTICLES[activeIndex - 1] : null;
  const nextArticle =
    activeIndex < DOC_ARTICLES.length - 1
      ? DOC_ARTICLES[activeIndex + 1]
      : null;

  const categories = Array.from(
    new Set(filteredArticles.map((a) => a.category))
  );

  return (
    <LandingLayout>
      {/* Hero with Search */}
      <section className="py-12 sm:py-16">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <SlitRiseText
            as="h1"
            text="Platform Guides & Reference"
            splitBy="words"
            staggerDuration={0.05}
            trigger="mount"
            className="text-3xl font-bold tracking-tight text-white sm:text-4xl"
          />
          <SlitRiseText
            as="p"
            text="Search guides for dataset ingestion, cleaning, quality, EDA, pipelines, ML, and reporting."
            splitBy="words"
            staggerDuration={0.018}
            delay={0.16}
            trigger="mount"
            className="mt-2 text-sm text-slate-300"
          />

          <div className="relative mx-auto mt-6 max-w-xl">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              aria-label="Search documentation"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search documentation topics (e.g., cleaning, quality, pipeline, PDF)..."
              className="h-11 w-full rounded-full border border-white/15 bg-white/[0.055] pl-11 pr-10 text-sm leading-[1.4] text-white placeholder:text-slate-400 focus:border-emerald-400/60 focus:outline-none focus:ring-2 focus:ring-emerald-400/20"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Main Content + Sidebar */}
      <section className="py-10 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Mobile Sidebar Toggle */}
          <div className="mb-4 flex items-center justify-between lg:hidden">
            <button
              type="button"
              onClick={() => setSidebarOpen((p) => !p)}
              className="inline-flex items-center gap-2 rounded-[10px] border border-white/15 bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-white"
            >
              {sidebarOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
              Documentation topics
            </button>
            <span className="text-xs text-slate-400">
              {activeArticle.category}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Sidebar */}
            <aside
              className={`lg:col-span-3 ${
                sidebarOpen ? "block" : "hidden lg:block"
              }`}
            >
              <nav
                aria-label="Documentation navigation"
                className="nexora-glass sticky top-24 space-y-5 rounded-2xl p-5"
              >
                {categories.length === 0 ? (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-400">
                      No matching articles for &quot;{query}&quot;.
                    </p>
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-white/[0.12]"
                    >
                      Clear search
                    </button>
                  </div>
                ) : (
                  categories.map((cat) => {
                    const isExpanded =
                      Boolean(query.trim()) ||
                      cat === activeArticle.category ||
                      !collapsedCats[cat];
                    return (
                      <div key={cat}>
                        <button
                          type="button"
                          onClick={() =>
                            setCollapsedCats((prev) => ({
                              ...prev,
                              [cat]: !prev[cat],
                            }))
                          }
                          aria-expanded={isExpanded}
                          className="flex w-full items-center justify-between text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400 hover:text-white"
                        >
                          <span>{cat}</span>
                          <ChevronDown
                            className={`h-3.5 w-3.5 transition-transform ${
                              isExpanded ? "" : "-rotate-90"
                            }`}
                          />
                        </button>
                        {isExpanded && (
                          <ul className="mt-2 space-y-1">
                            {filteredArticles
                              .filter((a) => a.category === cat)
                              .map((article) => {
                                const isActive =
                                  article.slug === activeArticle.slug;
                                return (
                                  <li key={article.slug}>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        navigate(`/docs/${article.slug}`);
                                        setSidebarOpen(false);
                                      }}
                                      className={`w-full rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                                        isActive
                                          ? "border border-emerald-400/30 bg-emerald-500/15 text-emerald-200"
                                          : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
                                      }`}
                                    >
                                      {article.title}
                                    </button>
                                  </li>
                                );
                              })}
                          </ul>
                        )}
                      </div>
                    );
                  })
                )}
              </nav>
            </aside>

            {/* Article View */}
            <article className="lg:col-span-9">
              <ScrollReveal key={activeArticle.slug} variant="card">
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 sm:p-10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                    {activeArticle.category}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      activeArticle.status === "available"
                        ? "bg-emerald-500/15 text-emerald-200"
                        : "bg-amber-500/15 text-amber-200"
                    }`}
                  >
                    {activeArticle.status === "available"
                      ? "Available"
                      : "Planned"}
                  </span>
                </div>

                <h2 className="mt-3 text-2xl font-bold text-white sm:text-3xl">
                  {activeArticle.title}
                </h2>
                <p className="mt-2 text-sm text-slate-300">
                  {activeArticle.summary}
                </p>

                <div className="mt-8 space-y-8 border-t border-white/10 pt-8">
                  {activeArticle.sections.map((sec) => (
                    <section key={sec.heading} className="space-y-3">
                      <h3 className="text-lg font-semibold text-white">
                        {sec.heading}
                      </h3>
                      <p className="text-sm leading-relaxed text-slate-300">
                        {sec.body}
                      </p>
                      {sec.bullets && (
                        <ul className="space-y-2 pl-4 text-sm text-slate-300 list-disc">
                          {sec.bullets.map((b) => (
                            <li key={b}>{b}</li>
                          ))}
                        </ul>
                      )}
                      {sec.code && (
                        <pre className="overflow-x-auto rounded-xl bg-white/[0.055] p-4 font-mono text-xs text-emerald-200">
                          <code>{sec.code}</code>
                        </pre>
                      )}
                    </section>
                  ))}
                </div>

                {/* Previous / Next Navigation */}
                <div className="mt-10 flex flex-col justify-between gap-3 border-t border-white/10 pt-6 sm:flex-row">
                  {prevArticle ? (
                    <Link
                      to={`/docs/${prevArticle.slug}`}
                      className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.055] px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-emerald-400/40"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      {prevArticle.title}
                    </Link>
                  ) : (
                    <span />
                  )}

                  {nextArticle && (
                    <Link
                      to={`/docs/${nextArticle.slug}`}
                      className="inline-flex items-center justify-end gap-2 rounded-lg border border-white/10 bg-white/[0.055] px-4 py-2.5 text-xs font-semibold text-emerald-200 hover:border-emerald-400/40"
                    >
                      {nextArticle.title}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              </div>
              </ScrollReveal>
            </article>
          </div>
        </div>
      </section>

      {/* Connected Snake-Chained "How It Works" Process */}
      <ConnectedStepsProcess className="pb-20 pt-4" />
    </LandingLayout>
  );
}
