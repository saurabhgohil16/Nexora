import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  Activity,
  Database,
  FileText,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";

import { AuroraBackground } from "@/components/effects/AuroraBackground";
import { MagneticDotGrid } from "@/components/effects/MagneticDotGrid";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { SignOutConfirmModal } from "@/components/ui/SignOutConfirmModal";
import { cn } from "@/utils/cn";
import { useAuth } from "@/context/AuthContext";
import { tokenStorage } from "@/services/api";
import {
  adminService,
  type AdminUser,
} from "@/services/adminService";
import { AdminDashboardPage, type AdminTab } from "@/pages/admin/AdminDashboardPage";

const NAV_ITEMS: Array<{
  id: AdminTab;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "users", label: "User Management", icon: Users },
  { id: "workspaces", label: "Workspaces", icon: FolderKanban },
  { id: "datasets", label: "Datasets", icon: Database },
  { id: "health", label: "System Health", icon: Activity },
  { id: "audit", label: "Audit Logs", icon: FileText },
  { id: "config", label: "Configuration", icon: Settings },
];

export function AdminLayout() {
  const navigate = useNavigate();
  const { user, isLoading, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signOutModalOpen, setSignOutModalOpen] = useState(false);

  useEffect(() => {
    const onExpired = () => {
      navigate("/", { replace: true });
    };
    window.addEventListener("nexora:admin-session-expired", onExpired);
    return () => {
      window.removeEventListener("nexora:admin-session-expired", onExpired);
    };
  }, [navigate]);

  if (!tokenStorage.getAccessToken()) {
    return <Navigate to="/" replace />;
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080B0A] text-sm text-white/60">
        Verifying Super Admin session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  // Strictly enforce SUPER_ADMIN only; zero Control Room access
  if (user.system_role !== "SUPER_ADMIN") {
    return <Navigate to={user.system_role === "ADMIN" ? "/admin" : "/app"} replace />;
  }

  const admin: AdminUser = {
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    job_title: user.job_title,
    system_role: user.system_role,
    is_active: user.is_active,
    created_at: user.created_at,
  };

  function handleLogout() {
    setSignOutModalOpen(true);
  }

  async function confirmLogout() {
    setSignOutModalOpen(false);
    try {
      await adminService.logout();
    } catch {
      // ignore
    }
    await logout();
    navigate("/", { replace: true });
  }

  const currentLabel =
    NAV_ITEMS.find((i) => i.id === activeTab)?.label ?? "Overview";

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
        <BrandLogo to="/super-admin" size="sm" badge="Super" />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="grid size-8 place-items-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="px-3 pt-4 pb-2">
        <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
            <ShieldCheck className="size-3.5" />
            {admin?.system_role || "ADMIN"}
          </div>
          <p className="mt-0.5 truncate text-xs text-white/65">
            {admin?.email || "Verifying session..."}
          </p>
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
                "sq-btn flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors",
                active
                  ? "border border-emerald-400/30 bg-emerald-500/15 text-emerald-200 shadow-sm"
                  : "border border-transparent text-white/65 hover:bg-white/5 hover:text-white"
              )}
            >
              <Icon
                className={cn(
                  "size-4 shrink-0",
                  active ? "text-emerald-300" : "text-white/50"
                )}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <button
          type="button"
          onClick={handleLogout}
          className="sq-btn flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm font-medium text-white/75 transition hover:border-red-400/30 hover:bg-red-500/10 hover:text-red-200"
        >
          <LogOut className="size-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative isolate min-h-screen w-full overflow-x-hidden bg-[#080B0A] text-white">
      <AuroraBackground />
      <MagneticDotGrid />

        {/* Desktop Sidebar */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-white/10 bg-[#0A100E]/85 backdrop-blur-2xl lg:block">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="relative z-10 h-full w-64 border-r border-white/10 bg-[#0A100E]/95 backdrop-blur-2xl">
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Main Shell */}
        <div className="relative z-10 flex min-h-screen flex-1 flex-col lg:pl-64">
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-white/10 bg-[#0A100E]/75 px-4 backdrop-blur-xl sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="sq-icon-btn grid size-9 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/75 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="size-4" />
              </button>
              <div>
                <h1 className="text-base font-semibold tracking-tight text-white">
                  {currentLabel}
                </h1>
                <p className="text-[11px] text-white/45">
                  NEXORA Platform Administration
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 sm:inline-flex">
                {admin?.full_name || admin?.email}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="sq-icon-btn grid size-9 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/65 transition hover:border-red-400/30 hover:bg-red-500/10 hover:text-red-200"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="size-4" />
              </button>
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6 lg:p-8">
            <AdminDashboardPage activeTab={activeTab} admin={admin} />
          </main>
        </div>

        <SignOutConfirmModal
          open={signOutModalOpen}
          onClose={() => setSignOutModalOpen(false)}
          onConfirm={confirmLogout}
          userEmail={admin.email}
        />
    </div>
  );
}

export default AdminLayout;
