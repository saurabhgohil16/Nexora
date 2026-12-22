import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Bell,
  BrainCircuit,
  Building2,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Database,
  ExternalLink,
  FileText,
  GitBranch,
  MailOpen,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ButtonHoldAndRelease } from "@/components/ui/hold-and-release-button";
import { Card } from "@/components/ui/Card";
import { GlassSelect } from "@/components/ui/GlassSelect";
import { SquashSegmentedToggle } from "@/components/ui/SquashSegmentedToggle";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { notificationService } from "@/services/notificationService";
import {
  NOTIFICATION_CATEGORY_LABELS,
  type NotificationCategory,
  type NotificationItem,
} from "@/types/notification";

function categoryIcon(cat: NotificationCategory) {
  switch (cat) {
    case "dataset_uploaded":
    case "dataset_processed":
      return <Database className="h-4 w-4 text-emerald-400" />;
    case "dataset_failed":
    case "pipeline_failed":
    case "ml_failed":
      return <AlertTriangle className="h-4 w-4 text-rose-200" />;
    case "cleaning_completed":
      return <Sparkles className="h-4 w-4 text-emerald-400" />;
    case "quality_completed":
      return <ShieldCheck className="h-4 w-4 text-[#108A58]" />;
    case "pipeline_completed":
      return <GitBranch className="h-4 w-4 text-emerald-400" />;
    case "ml_completed":
      return <BrainCircuit className="h-4 w-4 text-emerald-400" />;
    case "report_generated":
      return <FileText className="h-4 w-4 text-emerald-400" />;
    default:
      return <Building2 className="h-4 w-4 text-slate-300" />;
  }
}

export function NotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<"all" | "unread" | "read">(
    "all"
  );
  const [categoryFilter, setCategoryFilter] = useState<
    NotificationCategory | ""
  >("");
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<NotificationItem | null>(
    null
  );
  const [navNotice, setNavNotice] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["notifications", statusFilter, categoryFilter, page],
    queryFn: () =>
      notificationService.list({
        status: statusFilter,
        category: categoryFilter,
        page,
        page_size: 15,
      }),
  });

  const { data: prefs } = useQuery({
    queryKey: ["notification-preferences"],
    queryFn: notificationService.getPreferences,
  });

  const invalidateAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ["notifications"] });
    await queryClient.invalidateQueries({
      queryKey: ["notifications-unread-count"],
    });
    await queryClient.invalidateQueries({ queryKey: ["notifications-recent"] });
  };

  const handleOpenResource = async (item: NotificationItem) => {
    setNavNotice(null);
    if (!item.is_read) {
      await notificationService.markRead(item.id);
      await invalidateAll();
    }
    const resolved = await notificationService.resolveDestination(item.id);
    if (!resolved.valid && resolved.reason) {
      setNavNotice(resolved.reason);
      return;
    }
    navigate(resolved.destination_path);
  };

  const handleTogglePref = async (cat: string) => {
    if (!prefs) return;
    const updated = { ...prefs, [cat]: !prefs[cat] };
    await notificationService.updatePreferences(updated);
    await queryClient.invalidateQueries({
      queryKey: ["notification-preferences"],
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-white">
            Notifications
          </h1>
          <p className="text-sm text-slate-400">
            Real-time alerts from dataset uploads, cleaning, quality checks,
            pipelines, ML training, and reports.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {data && (
            <div className="flex items-center gap-2 text-xs">
              <Badge variant="neutral">{data.total} Total</Badge>
              <Badge variant={data.unread_count > 0 ? "info" : "success"}>
                {data.unread_count} Unread
              </Badge>
            </div>
          )}
          <Button
            variant="outline"
            disabled={!data || data.unread_count === 0}
            onClick={async () => {
              await notificationService.markAllRead();
              await invalidateAll();
            }}
          >
            <CheckCheck className="h-4 w-4" />
            Mark All as Read
          </Button>
        </div>
      </div>

      {navNotice && (
        <div className="rounded-xl border border-[#FDE68A] bg-amber-500/15 px-4 py-2.5 text-xs font-medium text-amber-200">
          {navNotice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Notification List */}
        <div className="space-y-4 lg:col-span-8">
          {/* Filters */}
          <Card className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
            <SquashSegmentedToggle
              ariaLabel="Filter notifications by read status"
              layoutId="notifications-status-toggle"
              value={statusFilter}
              onChange={(s) => {
                setStatusFilter(s);
                setPage(1);
              }}
              options={[
                { value: "all", label: "All" },
                { value: "unread", label: "Unread" },
                { value: "read", label: "Read" },
              ]}
            />

            <GlassSelect
              ariaLabel="Filter notifications by category"
              value={categoryFilter}
              onChange={(val) => {
                setCategoryFilter(val as NotificationCategory | "");
                setPage(1);
              }}
              className="w-52"
              triggerClassName="h-9 rounded-full px-3.5 text-xs font-medium text-slate-200"
              options={[
                { value: "", label: "All Categories" },
                ...Object.entries(NOTIFICATION_CATEGORY_LABELS).map(([k, lbl]) => ({
                  value: k,
                  label: lbl,
                })),
              ]}
            />
          </Card>

          <Card className="overflow-hidden p-0">
            {isError ? (
              <div className="p-8 text-center text-sm font-medium text-rose-200">
                Failed to load notifications.
              </div>
            ) : isLoading ? (
              <GlobalLoader mode="section" message="Loading notifications..." />
            ) : !data || data.items.length === 0 ? (
              <div className="p-12 text-center">
                <Bell className="mx-auto h-8 w-8 text-slate-400" />
                <p className="mt-2 text-sm font-semibold text-white">
                  No notifications
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Notifications appear automatically as you upload datasets, run
                  pipelines, and train models.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.08]">
                {data.items.map((item) => (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between gap-3 p-4 transition-colors sm:flex-row sm:items-center ${
                      item.is_read ? "bg-white/[0.04]" : "bg-emerald-500/[0.08]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenResource(item)}
                      className="flex flex-1 items-start gap-3 text-left"
                    >
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.055]">
                        {categoryIcon(item.category)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-white">
                            {item.title}
                          </span>
                          {!item.is_read && (
                            <span className="h-2 w-2 rounded-full bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.7)]" />
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-300">
                          {item.message}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {new Date(item.created_at).toLocaleString()}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 self-end sm:self-center">
                      <button
                        type="button"
                        title="Open related resource"
                        onClick={() => handleOpenResource(item)}
                        className="rounded-lg p-1.5 text-emerald-400 hover:bg-emerald-500/15"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title={item.is_read ? "Mark as unread" : "Mark as read"}
                        onClick={async () => {
                          if (item.is_read) {
                            await notificationService.markUnread(item.id);
                          } else {
                            await notificationService.markRead(item.id);
                          }
                          await invalidateAll();
                        }}
                        className="rounded-lg p-1.5 text-slate-300 hover:bg-white/[0.06]"
                      >
                        <MailOpen className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title="Delete"
                        onClick={() => setDeleteTarget(item)}
                        className="rounded-lg p-1.5 text-rose-200 hover:bg-[#FEE2E2]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {data && data.total_pages > 1 && (
              <div className="flex items-center justify-between border-t border-white/10 px-5 py-3 text-xs text-slate-400">
                <span>
                  Page {data.page} of {data.total_pages}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={page >= data.total_pages}
                    onClick={() => setPage((p) => p + 1)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* Right: Notification Preferences */}
        <Card className="h-fit p-5 lg:col-span-4">
          <h2 className="text-base font-semibold text-white">
            Notification Preferences
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Choose which platform events generate notifications for your account.
          </p>

          {!prefs ? (
            <GlobalLoader mode="section" message="Loading preferences..." />
          ) : (
            <div className="mt-4 space-y-2.5">
              {Object.entries(NOTIFICATION_CATEGORY_LABELS).map(
                ([key, label]) => (
                  <label
                    key={key}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-white/[0.055] px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-slate-200">{label}</span>
                    <input
                      type="checkbox"
                      checked={prefs[key] !== false}
                      onChange={() => handleTogglePref(key)}
                      className="accent-emerald-400"
                    />
                  </label>
                )
              )}
            </div>
          )}
        </Card>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget &&
        createPortal(
          <div className="nexora-modal-backdrop fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm">
            <div className="nexora-modal-panel w-full max-w-sm rounded-[22px] border border-white/15 bg-[#0d141a] p-6 shadow-2xl">
              <h2 className="text-lg font-semibold text-white">
                Delete Notification?
              </h2>
              <p className="mt-2 text-xs text-slate-400">
                Remove &quot;{deleteTarget.title}&quot; permanently?
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => setDeleteTarget(null)}
                >
                  Cancel
                </Button>
                <ButtonHoldAndRelease
                  label="Hold to Delete"
                  holdingLabel="Keep holding..."
                  onHoldComplete={async () => {
                    await notificationService.remove(deleteTarget.id);
                    setDeleteTarget(null);
                    await invalidateAll();
                  }}
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
