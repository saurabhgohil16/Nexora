import {
  ArrowRight,
  Bell,
  BookOpen,
  BrainCircuit,
  Building2,
  Clock,
  Compass,
  Database,
  FileText,
  GitBranch,
  GraduationCap,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { useWorkspace } from "@/context/WorkspaceContext";
import {
  SEARCH_TYPE_LABELS,
  searchService,
  type RecommendationsResponse,
  type SearchResourceType,
  type SearchResponse,
  type SearchResultItem,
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

const QUICK_NL_PROMPTS = [
  "Find my latest uploaded dataset",
  "Show datasets with missing values",
  "Which datasets have not been cleaned?",
  "charts",
  "workflow",
];

function highlightMatch(text: string, query: string) {
  const q = query.trim();
  if (!q || q.length < 2) return text;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded bg-emerald-500/30 px-0.5 text-emerald-200">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}

interface SmartSearchModalProps {
  open: boolean;
  onClose: () => void;
}

export function SmartSearchModal({ open, onClose }: SmartSearchModalProps) {
  const { activeWorkspace } = useWorkspace();
  const navigate = useNavigate();
  const location = useLocation();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [query, setQuery] = useState("");
  const [data, setData] = useState<SearchResponse | null>(null);
  const [recs, setRecs] = useState<RecommendationsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  // Focus input when opened and fetch recommendations
  useEffect(() => {
    if (!open) return;
    setActiveIndex(0);
    setError(null);
    window.setTimeout(() => inputRef.current?.focus(), 40);
    searchService
      .getRecommendations(activeWorkspace?.id)
      .then(setRecs)
      .catch(() => setRecs(null));
  }, [open, activeWorkspace?.id]);

  // Debounced search with AbortController
  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setData(null);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError(null);
      searchService
        .search({
          q: trimmed,
          workspace_id: activeWorkspace?.id,
          context_path: location.pathname,
          page_size: 12,
          signal: controller.signal,
        })
        .then((res) => {
          setData(res);
          setActiveIndex(0);
        })
        .catch((err) => {
          if (err?.name !== "CanceledError" && err?.code !== "ERR_CANCELED") {
            setError("Unable to complete search right now.");
          }
        })
        .finally(() => setLoading(false));
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, activeWorkspace?.id, location.pathname]);

  const navigableItems = useMemo(() => {
    if (query.trim() && data) return data.results;
    return [] as SearchResultItem[];
  }, [query, data]);

  const handleSelectResult = (item: SearchResultItem) => {
    if (query.trim()) {
      void searchService
        .recordSearch({
          query: query.trim(),
          category: item.type,
          selected_resource_type: item.type,
          selected_resource_id: item.id,
        })
        .catch(() => {});
    }
    onClose();
    navigate(item.destination);
  };

  const handleOpenFullPage = () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    void searchService.recordSearch({ query: trimmed }).catch(() => {});
    onClose();
    navigate(`/app/search?q=${encodeURIComponent(trimmed)}`);
  };

  const handleClearHistory = async () => {
    await searchService.clearHistory().catch(() => {});
    setRecs((prev) => (prev ? { ...prev, recent_searches: [] } : null));
  };

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown" && navigableItems.length > 0) {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % navigableItems.length);
      } else if (e.key === "ArrowUp" && navigableItems.length > 0) {
        e.preventDefault();
        setActiveIndex(
          (prev) => (prev - 1 + navigableItems.length) % navigableItems.length
        );
      } else if (e.key === "Enter") {
        if (navigableItems[activeIndex]) {
          e.preventDefault();
          handleSelectResult(navigableItems[activeIndex]);
        } else if (query.trim()) {
          e.preventDefault();
          handleOpenFullPage();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Smart Search Command Palette"
      className="nexora-modal-backdrop fixed inset-0 z-50 flex items-start justify-center bg-[#0f172a]/40 px-4 pt-[10vh] backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="nexora-palette-panel nexora-glass-thick w-full max-w-2xl overflow-hidden rounded-[24px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3.5">
          <Search className="h-5 w-5 shrink-0 text-emerald-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search datasets, columns, charts, pipelines, docs, or ask in plain English..."
            aria-label="Search NEXORA"
            className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              className="rounded-lg p-1 text-slate-400 hover:bg-[#e8edf3] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <kbd className="hidden rounded-md border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-slate-400 sm:inline-block">
            ESC
          </kbd>
        </div>

        {/* Body */}
        <div className="max-h-[60vh] overflow-y-auto p-3">
          {loading ? (
            <GlobalLoader mode="section" message="Searching across workspace..." />
          ) : error ? (
            <p className="py-8 text-center text-xs text-rose-200">{error}</p>
          ) : query.trim() && data ? (
            <div className="space-y-3">
              {/* Intent / Expanded Synonyms Banner */}
              {(data.detected_intent || data.expanded_terms.length > 0) && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/15 px-3 py-2 text-[11px] text-emerald-200">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  {data.detected_intent && (
                    <span className="font-semibold">
                      Intent: {data.detected_intent.replace(/_/g, " ")} ·
                    </span>
                  )}
                  {data.expanded_terms.slice(0, 5).map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setQuery(term)}
                      className="rounded bg-white/[0.10] px-1.5 py-0.5 text-[10px] text-slate-200 hover:bg-emerald-500/30"
                    >
                      +{term}
                    </button>
                  ))}
                </div>
              )}

              {data.results.length === 0 ? (
                <div className="py-8 text-center space-y-3">
                  <p className="text-sm text-slate-300">
                    No results found for &quot;{query}&quot;.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {data.suggestions.map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => setQuery(sug)}
                        className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-xs text-emerald-200 hover:bg-emerald-500/15"
                      >
                        Try &quot;{sug}&quot;
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  {data.results.map((item, idx) => {
                    const Icon = TYPE_ICONS[item.type] || Search;
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={`${item.type}-${item.id}`}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => handleSelectResult(item)}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                          isActive
                            ? "bg-emerald-500/15 text-white ring-1 ring-inset ring-emerald-400/40"
                            : "text-slate-200 hover:bg-white/[0.08]"
                        }`}
                      >
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-emerald-400">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-medium text-white">
                              {highlightMatch(item.title, query)}
                            </span>
                            <span className="shrink-0 rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-slate-300">
                              {SEARCH_TYPE_LABELS[item.type]}
                            </span>
                          </div>
                          <p className="truncate text-xs text-slate-400">
                            {item.description}
                            {item.matched_reason
                              ? ` · ${item.matched_reason}`
                              : ""}
                          </p>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4 p-1">
              {/* Recent Searches */}
              {recs && recs.recent_searches.length > 0 && (
                <div>
                  <div className="flex items-center justify-between px-2 pb-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Recent Searches
                    </span>
                    <button
                      type="button"
                      onClick={handleClearHistory}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-200"
                    >
                      <Trash2 className="h-3 w-3" />
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 px-2">
                    {recs.recent_searches.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => setQuery(h.query)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 text-xs text-slate-200 hover:border-emerald-400/40 hover:text-white"
                      >
                        <Clock className="h-3 w-3 text-slate-400" />
                        {h.query}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Context-Aware Recommendations */}
              {recs && recs.recommendations.length > 0 && (
                <div>
                  <div className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Recommended Next Steps
                  </div>
                  <div className="space-y-1">
                    {recs.recommendations.map((rec) => (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          navigate(rec.destination);
                        }}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-white/[0.08]"
                      >
                        <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-white">
                            {rec.title}
                          </p>
                          <p className="truncate text-[11px] text-slate-400">
                            {rec.description}
                          </p>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Natural-Language Query Starters */}
              <div>
                <div className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Try Asking
                </div>
                <div className="flex flex-wrap gap-1.5 px-2">
                  {QUICK_NL_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => setQuery(prompt)}
                      className="rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[11px] text-slate-300 hover:border-emerald-400/40 hover:text-emerald-200"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/10 px-4 py-2.5 text-[11px] text-slate-400">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Open</span>
            <span>Esc Close</span>
          </div>
          {query.trim() && (
            <button
              type="button"
              onClick={handleOpenFullPage}
              className="font-semibold text-emerald-400 hover:underline"
            >
              View all results →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
