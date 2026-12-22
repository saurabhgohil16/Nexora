import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowLeft,
  Database,
  FileText,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  MailPlus,
  Menu,
  Settings,
  ShieldCheck,
  User as UserIcon,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";

import { AuroraBackground } from "@/components/effects/AuroraBackground";
import { MagneticDotGrid } from "@/components/effects/MagneticDotGrid";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { SignOutConfirmModal } from "@/components/ui/SignOutConfirmModal";
import { useAuth } from "@/context/AuthContext";
import {
  WorkspaceAdminPage,
  type WorkspaceAdminTab,
} from "@/pages/admin/WorkspaceAdminPage";
import { tokenStorage } from "@/services/api";
import { workspaceAdminService } from "@/services/workspaceAdminService";
import { cn } from "@/utils/cn";

const NAV_ITEMS: Array<{
  id: WorkspaceAdminTab;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "workspaces", label: "My Workspaces", icon: FolderKanban },
  { id: "members", label: "Members", icon: Users },
  { id: "invitations", label: "Invitations", icon: MailPlus },
  { id: "datasets", label: "Datasets", icon: Database },
  { id: "activity", label: "Activity", icon: Activity },
  { id: "audit", label: "Audit Logs", icon: FileText },
  { id: "settings", label: "Workspace Settings", icon: Settings },
  { id: "profile", label: "My Profile", icon: UserIcon },
];

export function WorkspaceAdminLayout() {
  const navigate = useNavigate();
  const { user, isLoading, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<WorkspaceAdminTab>("overview");
  const [selectedWsId, setSelectedWsId] = useState<string>("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signOutModalOpen, setSignOutModalOpen] = useState(false);

  const hasToken = Boolean(tokenStorage.getAccessToken());

  const workspacesQuery = useQuery({
    queryKey: ["ws-admin", "workspaces"],
    queryFn: () => workspaceAdminService.listWorkspaces(),
    enabled: hasToken && Boolean(user),
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
  });

  const workspaces = workspacesQuery.data ?? [];

  useEffect(() => {
    if (workspaces.length > 0 && !workspaces.some((w) => w.id === selectedWsId)) {
      setSelectedWsId(workspaces[0].id);
    }
  }, [workspaces, selectedWsId]);

  if (!hasToken) {
    return <Navigate to="/" replace />;
  }

  if (isLoading || workspacesQuery.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080B0A] text-sm text-white/60">
        Verifying workspace admin permissions...
      </div>
    );
  }

  // SUPER_ADMIN must ONLY use /super-admin, never /admin
  if (user?.system_role === "SUPER_ADMIN") {
    return <Navigate to="/super-admin" replace />;
  }

  const isSystemAdmin = user?.system_role === "ADMIN";
  if (!isSystemAdmin && workspaces.length === 0) {
    return <Navigate to="/app" replace />;
  }

  const selectedWorkspace =
    workspaces.find((w) => w.id === selectedWsId) ?? workspaces[0] ?? null;

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
        <BrandLogo to="/app" size="sm" badge="Admin" />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="grid size-8 place-items-center rounded-lg text-white/60 hover:bg-white/10 lg:hidden"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="px-3 pt-4 pb-2">
        <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
            <ShieldCheck className="size-3.5" />
            Workspace Admin
          </div>
          {workspaces.length > 0 && (
            <select
              value={selectedWorkspace?.id || ""}
              onChange={(e) => setSelectedWsId(e.target.value)}
              className="mt-2 h-8 w-full rounded-lg border border-white/15 bg-black/40 px-2 text-xs text-white outline-none"
            >
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name} ({ws.my_role})
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileOpen(false);
              }}
              className={cn(
                "sq-btn flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors",
                active
                  ? "border border-emerald-400/30 bg-emerald-500/15 text-emerald-200"
                  : "border border-transparent text-white/65 hover:bg-white/5 hover:text-white"
              )}
            >
              <Icon className={cn("size-4 shrink-0", active ? "text-emerald-300" : "text-white/45")} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-white/10 p-3">
        <Link
          to="/app"
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
        >
          <ArrowLeft className="size-3.5" />
          Open Control Room
        </Link>
        <button
          type="button"
          onClick={() => setSignOutModalOpen(true)}
          className="sq-btn flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-white/75 transition hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-rose-200"
        >
          <LogOut className="size-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative isolate min-h-screen w-full overflow-x-hidden bg-[#080B0A] text-white">
      <AuroraBackground />
      <MagneticDotGrid />

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-white/10 bg-[#0A100E]/85 backdrop-blur-2xl lg:block">
        {sidebar}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 h-full w-64 border-r border-white/10 bg-[#0A100E]/95">
            {sidebar}
          </aside>
        </div>
      )}

      <div className="relative z-10 flex min-h-screen flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-white/10 bg-[#0A100E]/75 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="grid size-9 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/75 lg:hidden"
            >
              <Menu className="size-4" />
            </button>
            <div>
              <h1 className="text-base font-semibold text-white">
                {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
              </h1>
              <p className="text-[11px] text-white/45">Workspace Administration</p>
            </div>
          </div>
          <span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
            {user?.email}
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <WorkspaceAdminPage
            activeTab={activeTab}
            selectedWorkspace={selectedWorkspace}
            workspaces={workspaces}
            onSelectWorkspace={setSelectedWsId}
          />
        </main>
      </div>

      <SignOutConfirmModal
        open={signOutModalOpen}
        onClose={() => setSignOutModalOpen(false)}
        onConfirm={async () => {
          setSignOutModalOpen(false);
          await logout();
          navigate("/", { replace: true });
        }}
        userEmail={user?.email}
      />
    </div>
  );
}

export default WorkspaceAdminLayout;
