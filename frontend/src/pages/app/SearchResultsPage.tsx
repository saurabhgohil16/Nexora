import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Bell,
  BookOpen,
  BrainCircuit,
  Building2,
  Compass,
  Database,
  FileText,
  GitBranch,
  GraduationCap,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { Card } from "@/components/ui/Card";
import { GlassSelect } from "@/components/ui/GlassSelect";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { useWorkspace } from "@/context/WorkspaceContext";
import {
  SEARCH_TYPE_LABELS,
  searchService,
  type SearchResourceType,
} from "@/services/searchService";

const TYPE_ICONS: Record<SearchResourceType, typeof Search> = {
  module: Compass,
  workspace: Building2,
  dataset: Database,
  pipeline: GitBranch,
  report: FileText,
  ml_model: BrainCircuit,
  notification: Bell,
  academy: GraduationCap,
  docs: BookOpen,
};

export function SearchResultsPage() {
  const { activeWorkspace } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlQuery = searchParams.get("q") || "";
  const urlType = searchParams.get("type") || "all";
  const urlSort = (searchParams.get("sort") as "relevance" | "recent") || "relevance";

  const [inputQuery, setInputQuery] = useState(urlQuery);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["smart-search-page", urlQuery, urlType, urlSort, activeWorkspace?.id],
    queryFn: () =>
      searchService.search({
        q: urlQuery,
        type: urlType === "all" ? undefined : urlType,
        sort: urlSort,
        workspace_id: activeWorkspace?.id,
        page_size: 30,
      }),
    enabled: Boolean(urlQuery.trim()),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = inputQuery.trim();
    if (!trimmed) return;
    void searchService.recordSearch({ query: trimmed }).catch(() => {});
    setSearchParams({ q: trimmed, type: "all", sort: urlSort });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-semibold tracking-tight text-white">
          Smart Search
        </h1>
        <p className="text-sm text-slate-400">
          Search across modules, workspaces, datasets, columns, pipelines, ML
          models, reports, notifications, and Academy guides.
        </p>
      </div>

      <Card reveal={false} className="p-4">
        <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-400" />
            <input
              type="search"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              placeholder="Search or ask a question (e.g., Find my latest uploaded dataset)..."
              className="nexora-well h-11 w-full rounded-xl pl-10 pr-10 text-sm text-white placeholder:text-slate-400 focus:border-emerald-400/60 focus:outline-none"
            />
            {inputQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setInputQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <GlassSelect
            ariaLabel="Sort results"
            value={urlSort}
            onChange={(val) =>
              setSearchParams({ q: urlQuery, type: urlType, sort: val })
            }
            className="w-48"
            triggerClassName="h-11 rounded-xl px-3.5 text-xs font-medium text-white"
            options={[
              { value: "relevance", label: "Sort: Relevance" },
              { value: "recent", label: "Sort: Most Recent" },
            ]}
          />
          <button
            type="submit"
            className="h-11 rounded-xl bg-[#10B981] px-5 text-sm font-semibold text-[#032218] hover:bg-[#34D399]"
          >
            Search
          </button>
        </form>
      </Card>

      {!urlQuery.trim() ? (
        <Card className="py-12 text-center text-sm text-slate-400">
          Enter a keyword, column name, typo-tolerant query, or natural-language
          question above to search NEXORA.
        </Card>
      ) : isLoading ? (
        <Card reveal={false} className="p-10">
          <GlobalLoader mode="section" message="Searching authorized resources..." />
        </Card>
      ) : isError || !data ? (
        <Card className="p-8 text-center text-sm text-rose-200">
          Unable to load search results. Please try again.
        </Card>
      ) : (
        <div className="space-y-4">
          {/* Intent + Synonyms + Type Filters */}
          {(data.detected_intent || data.expanded_terms.length > 0) && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
              <Sparkles className="h-4 w-4 text-emerald-300" />
              {data.detected_intent && (
                <span className="font-semibold">
                  Detected intent: {data.detected_intent.replace(/_/g, " ")}
                </span>
              )}
              {data.expanded_terms.slice(0, 6).map((term) => (
                <span
                  key={term}
                  className="rounded-full border border-white/10 bg-white/[0.08] px-2.5 py-0.5 text-[11px] text-slate-200"
                >
                  +{term}
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setSearchParams({ q: urlQuery, type: "all", sort: urlSort })
              }
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${
                urlType === "all"
                  ? "bg-[#10B981] font-semibold text-[#032218]"
                  : "nexora-well text-slate-300 hover:text-white"
              }`}
            >
              All ({Object.values(data.counts_by_type).reduce((a, b) => a + b, 0)})
            </button>
            {Object.entries(data.counts_by_type).map(([t, count]) => (
              <button
                key={t}
                type="button"
                onClick={() =>
                  setSearchParams({ q: urlQuery, type: t, sort: urlSort })
                }
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${
                  urlType === t
                    ? "bg-[#10B981] font-semibold text-[#032218]"
                    : "nexora-well text-slate-300"
                }`}
              >
                {SEARCH_TYPE_LABELS[t as SearchResourceType] || t} ({count})
              </button>
            ))}
          </div>

          {data.results.length === 0 ? (
            <Card className="py-10 text-center space-y-3">
              <p className="text-sm text-slate-300">
                No results matched &quot;{urlQuery}&quot;.
              </p>
              <button
                type="button"
                onClick={() =>
                  setSearchParams({ q: urlQuery, type: "all", sort: urlSort })
                }
                className="nexora-well rounded-lg px-4 py-1.5 text-xs font-medium text-emerald-200"
              >
                Clear Type Filter
              </button>
            </Card>
          ) : (
            <div className="space-y-3">
              {data.results.map((item) => {
                const Icon = TYPE_ICONS[item.type] || Search;
                return (
                  <Link key={`${item.type}-${item.id}`} to={item.destination}>
                    <Card className="flex items-center gap-4 p-4 transition-[box-shadow,border-color] duration-150 hover:ring-1 hover:ring-emerald-400/40">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-sm font-semibold text-white">
                            {item.title}
                          </h2>
                          <span className="rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-slate-300">
                            {SEARCH_TYPE_LABELS[item.type]}
                          </span>
                          {item.matched_reason && (
                            <span className="text-[11px] text-emerald-400">
                              · {item.matched_reason}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-slate-400">
                          {item.description}
                          {item.workspace_name ? ` · ${item.workspace_name}` : ""}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
