import {
  BarChart3,
  Bell,
  BookOpen,
  BrainCircuit,
  Building2,
  Check,
  ChevronDown,
  Compass,
  Database,
  FileText,
  GitBranch,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  LineChart,
  LogOut,
  Menu,
  PanelLeftClose,
  Plus,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  X,
} from "lucide-react";
import { useIsFetching, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import { MagneticDotGrid } from "@/components/effects/MagneticDotGrid";
import { AuroraBackground } from "@/components/effects/AuroraBackground";
import { Badge } from "@/components/ui/Badge";
import { AnimatedBellContent } from "@/components/ui/bell-badge";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { SignOutConfirmModal } from "@/components/ui/SignOutConfirmModal";
import {
  Sidebar001,
  Sidebar001Content,
  Sidebar001Header,
  Sidebar001Item,
  Sidebar001Section,
} from "@/components/ui/sidebar-001";
import { ProductTourOverlay } from "@/components/onboarding/ProductTourOverlay";
import { WelcomeOnboardingModal } from "@/components/onboarding/WelcomeOnboardingModal";
import { SmartSearchModal } from "@/components/search/SmartSearchModal";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useAuth } from "@/context/AuthContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useWorkspace } from "@/context/WorkspaceContext";
import { ROUTE_TO_PAGE_TOUR } from "@/data/tourDefinitions";
import { notificationService } from "@/services/notificationService";
import { workspaceService } from "@/services/workspaceService";

export function AuthenticatedLayout() {
  const { user, logout } = useAuth();
  const {
    workspaces,
    activeWorkspace,
    isLoading: workspaceLoading,
    workspaceNotice,
    dismissWorkspaceNotice,
    switchWorkspace,
    refreshWorkspaces,
  } = useWorkspace();
  const { startTour, resetTours } = useOnboarding();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem("nexora_sidebar_collapsed") === "true";
    } catch {
      return false;
    }
  });
  const toggleSidebarCollapsed = (next: boolean) => {
    setSidebarCollapsed(next);
    try {
      localStorage.setItem("nexora_sidebar_collapsed", String(next));
    } catch {
      // ignore storage errors
    }
  };
  const [wsDropdownOpen, setWsDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [signOutModalOpen, setSignOutModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  const closeAllMenus = () => {
    setWsDropdownOpen(false);
    setNotifOpen(false);
    setHelpOpen(false);
    setUserMenuOpen(false);
  };

  // Close open navbar dropdowns & mobile drawer on route change
  useEffect(() => {
    closeAllMenus();
    setMobileDrawerOpen(false);
  }, [location.pathname]);

  // Close open dropdowns on outside click or Escape key
  useEffect(() => {
    const anyOpen = wsDropdownOpen || notifOpen || helpOpen || userMenuOpen;
    if (!anyOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        closeAllMenus();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeAllMenus();
        setMobileDrawerOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [wsDropdownOpen, notifOpen, helpOpen, userMenuOpen]);

  // Global Ctrl+K / Cmd+K shortcut for Smart Search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const [newWsName, setNewWsName] = useState("");
  const [newWsDesc, setNewWsDesc] = useState("");
  const [creatingWs, setCreatingWs] = useState(false);

  // Debounced global background fetch indicator (prevents flicker on fast cached requests)
  const isFetching = useIsFetching();
  const [showSyncIndicator, setShowSyncIndicator] = useState(false);

  useEffect(() => {
    if (isFetching > 0) {
      const timer = window.setTimeout(() => setShowSyncIndicator(true), 180);
      return () => window.clearTimeout(timer);
    }
    setShowSyncIndicator(false);
    return undefined;
  }, [isFetching]);

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ["notifications-unread-count"],
    queryFn: notificationService.getUnreadCount,
    refetchInterval: 15000,
  });

  const { data: recentNotifs } = useQuery({
    queryKey: ["notifications-recent"],
    queryFn: () => notificationService.list({ page: 1, page_size: 5 }),
    enabled: notifOpen,
  });

  const handleLogout = () => {
    setUserMenuOpen(false);
    setSignOutModalOpen(true);
  };

  const confirmLogout = async () => {
    setSignOutModalOpen(false);
    await logout();
    navigate("/", { replace: true });
  };

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWsName.trim()) return;
    setCreatingWs(true);
    try {
      const created = await workspaceService.create({
        name: newWsName.trim(),
        description: newWsDesc.trim() || undefined,
      });
      await refreshWorkspaces();
      switchWorkspace(created.id);
      setNewWsName("");
      setNewWsDesc("");
      setCreateModalOpen(false);
    } finally {
      setCreatingWs(false);
    }
  };

  const navItems = [
    { to: "/app", label: "Overview", icon: LayoutDashboard, end: true, tourId: "nav-overview" },
    { to: "/app/datasets", label: "Datasets", icon: Database, end: false, tourId: "nav-datasets" },
    { to: "/app/cleaning", label: "Cleaning Studio", icon: Sparkles, end: false, tourId: "nav-cleaning" },
    { to: "/app/quality", label: "Data Quality", icon: ShieldCheck, end: false, tourId: "nav-quality" },
    { to: "/app/eda", label: "EDA Explorer", icon: BarChart3, end: false, tourId: "nav-eda" },
    { to: "/app/visualizations", label: "Visualization Studio", icon: LineChart, end: false, tourId: "nav-visualizations" },
    { to: "/app/pipelines", label: "Pipelines", icon: GitBranch, end: false, tourId: "nav-pipelines" },
    { to: "/app/ml", label: "Predictive ML", icon: BrainCircuit, end: false, tourId: "nav-ml" },
    { to: "/app/reports", label: "Reports Center", icon: FileText, end: false, tourId: "nav-reports" },
    { to: "/app/academy", label: "Academy", icon: GraduationCap, end: false, tourId: "nav-academy" },
    { to: "/app/notifications", label: "Notifications", icon: Bell, end: false, tourId: "nav-notifications" },
    {
      to: "/app/settings",
      label: "Settings & Team",
      icon: Settings,
      end: false,
      tourId: "nav-settings",
    },
  ];

  const pageTourId = ROUTE_TO_PAGE_TOUR[location.pathname];

  return (
    <div className="nexora-wallpaper nexora-control-room flex min-h-screen gap-0 text-slate-100 lg:gap-4 lg:p-4">
      <AuroraBackground opacity={0.26} />
      <MagneticDotGrid />
      {/* Desktop Floating Glass Control-Room Sidebar with Sidebar001 Ruler-Tick Animations */}
      <Sidebar001
        defaultWidth={244}
        minWidth={210}
        maxWidth={340}
        collapsed={sidebarCollapsed}
        collapsedWidth={72}
        className="nexora-glass-thick sticky top-4 hidden h-[calc(100vh-2rem)] overflow-hidden rounded-[26px] lg:flex"
      >
        <Sidebar001Header
          className={`relative z-10 flex h-16 items-center ${
            sidebarCollapsed ? "justify-center px-2" : "justify-between gap-2 px-3.5"
          }`}
        >
          {sidebarCollapsed ? (
            <button
              type="button"
              onClick={() => toggleSidebarCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="sq-icon-btn inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors hover:bg-white/[0.08]"
            >
              <BrandLogo
                to={null}
                size="sm"
                hideWordmark
                title="Expand sidebar"
              />
            </button>
          ) : (
            <>
              <BrandLogo
                to="/"
                size="sm"
                title="NEXORA — Go to landing page"
              />
              <button
                type="button"
                onClick={() => toggleSidebarCollapsed(true)}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="sq-icon-btn inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-400 transition-colors hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </>
          )}
        </Sidebar001Header>

        <Sidebar001Content className="relative z-10">
          <nav data-tour="sidebar-nav" aria-label="Control room navigation">
            <Sidebar001Section label="Control Room">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = item.end
                  ? location.pathname === item.to
                  : location.pathname === item.to ||
                    location.pathname.startsWith(`${item.to}/`);
                return (
                  <Sidebar001Item
                    key={item.to}
                    href={item.to}
                    label={item.label}
                    isActive={isActive}
                    tourId={item.tourId}
                    icon={<Icon className="h-4 w-4" />}
                  />
                );
              })}
            </Sidebar001Section>
          </nav>
        </Sidebar001Content>
      </Sidebar001>

      {/* Mobile Drawer */}
      <div
        aria-hidden={!mobileDrawerOpen}
        ref={(el) => {
          if (!el) return;
          if (mobileDrawerOpen) {
            el.removeAttribute("inert");
          } else {
            el.setAttribute("inert", "");
          }
        }}
        className={`fixed inset-0 z-50 flex lg:hidden ${
          mobileDrawerOpen ? "pointer-events-auto" : "pointer-events-none"
        }`}
      >
        <div
          data-open={mobileDrawerOpen ? "true" : undefined}
          className="nexora-drawer-backdrop fixed inset-0 bg-black/65 backdrop-blur-sm"
          onClick={() => setMobileDrawerOpen(false)}
        />
        <aside
          data-open={mobileDrawerOpen ? "true" : undefined}
          className="nexora-drawer nexora-glass-thick relative z-10 m-3 flex w-64 flex-col rounded-[24px] p-4"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <BrandLogo
              to="/"
              size="sm"
              onClick={() => setMobileDrawerOpen(false)}
              title="NEXORA — Go to landing page"
            />
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              className="nexora-hit-area rounded-lg p-1 text-slate-400 hover:bg-white/5 hover:text-white"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="mt-4 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileDrawerOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors duration-[var(--dur-hover)] ${
                      isActive
                        ? "bg-[#10B981] text-[#042F1E] font-semibold"
                        : "text-slate-300 hover:bg-white/5 hover:text-emerald-400"
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </aside>
      </div>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Detached Floating Glass Top Bar */}
        <header
          ref={headerRef}
          className="nexora-glass-thick sticky top-3 z-30 mx-3 mt-3 flex h-[60px] items-center justify-between gap-2 rounded-[20px] px-3 sm:gap-4 sm:px-5 lg:top-4 lg:mx-0 lg:mt-0"
        >
          <div className="relative z-10 flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              aria-expanded={mobileDrawerOpen}
              onClick={() => setMobileDrawerOpen(true)}
              className="nexora-well shrink-0 rounded-xl p-2 text-slate-300 hover:text-white lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Workspace Selector */}
            <div data-tour="workspace-selector" className="relative min-w-0">
              <button
                type="button"
                aria-expanded={wsDropdownOpen}
                aria-haspopup="menu"
                onClick={() => {
                  setWsDropdownOpen((p) => !p);
                  setNotifOpen(false);
                  setHelpOpen(false);
                  setUserMenuOpen(false);
                }}
                className="nexora-well inline-flex max-w-full items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-sm font-medium text-slate-100 sm:gap-2 sm:px-3.5"
              >
                <Building2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span className="max-w-[96px] truncate sm:max-w-[160px]">
                  {activeWorkspace?.name || "Select Workspace"}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform duration-200 ease-[var(--ease-enter)] ${
                    wsDropdownOpen ? "rotate-180 text-emerald-300" : ""
                  }`}
                />
              </button>

              {wsDropdownOpen && (
                <div className="nexora-glass-thick nexora-popover origin-top-left absolute left-0 top-full z-50 mt-2.5 w-[min(288px,calc(100vw-24px))] rounded-[20px] p-2">
                  <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Your Workspaces
                  </div>
                  <div className="no-scrollbar max-h-60 space-y-1 overflow-y-auto">
                    {workspaces.map((ws) => (
                      <button
                        key={ws.id}
                        type="button"
                        onClick={() => {
                          switchWorkspace(ws.id);
                          setWsDropdownOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-white/5"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-100">
                            {ws.name}
                          </p>
                          <p className="text-[11px] capitalize text-slate-400">
                            {ws.role}
                          </p>
                        </div>
                        {ws.id === activeWorkspace?.id && (
                          <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                        )}
                      </button>
                    ))}
                  </div>
                  <div className="mt-2 border-t border-white/10 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setWsDropdownOpen(false);
                        setCreateModalOpen(true);
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-emerald-400 hover:bg-emerald-500/10"
                    >
                      <Plus className="h-4 w-4" />
                      Create Workspace
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Search + Notifications + User */}
          <div className="relative z-10 flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            {showSyncIndicator && (
              <div className="hidden items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-emerald-300 sm:flex">
                <GlobalLoader mode="inline" size="sm" message="Syncing" />
              </div>
            )}
            <button
              type="button"
              data-tour="topbar-search"
              onClick={() => {
                setSearchOpen(true);
                setNotifOpen(false);
                setWsDropdownOpen(false);
                setHelpOpen(false);
                setUserMenuOpen(false);
              }}
              className="nexora-well inline-flex h-9 items-center gap-2.5 rounded-xl px-3 text-xs text-slate-400 hover:text-white md:w-60"
              aria-label="Open smart search (Ctrl+K)"
            >
              <Search className="h-4 w-4 shrink-0 text-emerald-400" />
              <span className="hidden flex-1 text-left md:inline">
                Search workspace...
              </span>
              <kbd className="hidden rounded border border-white/15 bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-slate-400 md:inline-block">
                Ctrl+K
              </kbd>
            </button>

            {/* Notification Area */}
            <div data-tour="topbar-notifications" className="relative">
              <button
                type="button"
                aria-label={`Notifications, ${unreadCount} unread`}
                aria-expanded={notifOpen}
                onClick={() => {
                  setNotifOpen((p) => !p);
                  setWsDropdownOpen(false);
                  setHelpOpen(false);
                  setUserMenuOpen(false);
                }}
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 transition-colors hover:border-emerald-500/40 hover:text-white"
              >
                <AnimatedBellContent
                  unreadCount={unreadCount}
                  ringKey={notifOpen}
                />
              </button>

              {notifOpen && (
                <div className="nexora-glass-thick nexora-popover origin-top-right absolute right-0 top-full z-50 mt-2.5 w-[min(320px,calc(100vw-24px))] rounded-[20px] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">
                      Notifications
                    </span>
                    <Badge variant={unreadCount > 0 ? "success" : "neutral"}>
                      {unreadCount} Unread
                    </Badge>
                  </div>

                  <div className="no-scrollbar -mx-0.5 mt-3 max-h-64 space-y-2 overflow-y-auto px-0.5 py-0.5">
                    {!recentNotifs ? (
                      <GlobalLoader mode="section" message="Loading..." />
                    ) : recentNotifs.items.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-400">
                        No notifications yet.
                      </p>
                    ) : (
                      recentNotifs.items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={async () => {
                            if (!item.is_read) {
                              await notificationService.markRead(item.id);
                              await queryClient.invalidateQueries({
                                queryKey: ["notifications-unread-count"],
                              });
                              await queryClient.invalidateQueries({
                                queryKey: ["notifications-recent"],
                              });
                            }
                            const resolved =
                              await notificationService.resolveDestination(
                                item.id
                              );
                            setNotifOpen(false);
                            navigate(resolved.destination_path);
                          }}
                          className={`w-full rounded-xl border p-2.5 text-left text-xs transition-colors hover:bg-white/5 ${
                            item.is_read
                              ? "border-white/5 bg-white/[0.045]"
                              : "border-emerald-500/30 bg-emerald-500/10"
                          }`}
                        >
                          <p className="font-semibold text-white">
                            {item.title}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-slate-400">
                            {item.message}
                          </p>
                        </button>
                      ))
                    )}
                  </div>

                  <div className="mt-3 border-t border-white/10 pt-2.5 text-center">
                    <Link
                      to="/app/notifications"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs font-semibold text-emerald-400 hover:underline"
                    >
                      View All Notifications →
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Help & Tours Menu */}
            <div data-tour="topbar-help" className="relative">
              <button
                type="button"
                aria-label="Help and Product Tours"
                onClick={() => {
                  setHelpOpen((p) => !p);
                  setNotifOpen(false);
                  setWsDropdownOpen(false);
                  setUserMenuOpen(false);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 hover:border-emerald-500/40 hover:text-white"
              >
                <HelpCircle className="h-4 w-4" />
              </button>

              {helpOpen && (
                <div className="nexora-glass-thick nexora-popover origin-top-right absolute right-0 top-full z-50 mt-2.5 w-64 rounded-[20px] p-2">
                  <div className="border-b border-white/10 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Help &amp; Product Tours
                  </div>
                  <div className="mt-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setHelpOpen(false);
                        startTour("app-overview", false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-200 hover:bg-white/5 hover:text-emerald-400"
                    >
                      <Compass className="h-3.5 w-3.5 text-emerald-400" />
                      Start Product Tour
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHelpOpen(false);
                        startTour("data-workflow", false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-200 hover:bg-white/5 hover:text-emerald-400"
                    >
                      <GitBranch className="h-3.5 w-3.5 text-emerald-400" />
                      Data Workflow Tour
                    </button>
                    {pageTourId && pageTourId !== "app-overview" && (
                      <button
                        type="button"
                        onClick={() => {
                          setHelpOpen(false);
                          startTour(pageTourId, false);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-emerald-300 hover:bg-emerald-500/10"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Tour This Page
                      </button>
                    )}
                    <Link
                      to="/app/academy"
                      onClick={() => setHelpOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/5 hover:text-white"
                    >
                      <GraduationCap className="h-3.5 w-3.5 text-emerald-400" />
                      Open NEXORA Academy
                    </Link>
                    <Link
                      to="/app/academy/getting-started"
                      onClick={() => setHelpOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/5 hover:text-white"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Getting Started Guide
                    </Link>
                    <Link
                      to="/docs"
                      onClick={() => setHelpOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/5 hover:text-white"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Help &amp; Documentation
                    </Link>
                    <button
                      type="button"
                      onClick={async () => {
                        setHelpOpen(false);
                        await resetTours();
                        startTour("app-overview", false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl border-t border-white/10 px-3 py-2 pt-2.5 text-left text-xs font-medium text-slate-400 hover:bg-white/5 hover:text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Replay All Tours
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* User Dropdown */}
            <div data-tour="topbar-user" className="relative">
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen((p) => !p);
                  setWsDropdownOpen(false);
                  setNotifOpen(false);
                  setHelpOpen(false);
                }}
                className="flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1.5 pr-3 hover:border-emerald-500/40"
              >
                <UserAvatar
                  fullName={user?.full_name}
                  avatarFilename={user?.avatar_filename}
                  sizeClass="h-7 w-7"
                  textClass="text-xs"
                />
                <div className="hidden text-left sm:block">
                  <p className="text-xs font-semibold leading-tight text-white">
                    {user?.full_name}
                  </p>
                  <p className="text-[10px] leading-tight text-slate-400">
                    {user?.job_title || "Workspace Member"}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {userMenuOpen && (
                <div className="nexora-glass-thick nexora-popover origin-top-right absolute right-0 top-full z-50 mt-2.5 w-56 rounded-[20px] p-2">
                  <div className="border-b border-white/10 px-3 py-2">
                    <p className="truncate text-xs font-semibold text-white">
                      {user?.full_name}
                    </p>
                    <p className="truncate text-[11px] text-slate-400">
                      {user?.email}
                    </p>
                    {(user?.system_role === "ADMIN" ||
                      user?.system_role === "SUPER_ADMIN") && (
                      <span className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                        <ShieldCheck className="h-3 w-3" />
                        {user.system_role}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 space-y-1">
                    {user?.system_role === "ADMIN" && (
                      <Link
                        to="/admin"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Workspace Admin
                      </Link>
                    )}
                    <Link
                      to="/app/settings/profile"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/5 hover:text-white"
                    >
                      <UserIcon className="h-3.5 w-3.5" />
                      Profile
                    </Link>
                    <Link
                      to="/app/settings/security"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/5 hover:text-white"
                    >
                      <Settings className="h-3.5 w-3.5" />
                      Settings
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/10"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {workspaceNotice && (
            <div
              role="status"
              className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-amber-400/30 bg-amber-500/15 px-4 py-3 text-xs text-amber-200"
            >
              <span>{workspaceNotice}</span>
              <button
                type="button"
                aria-label="Dismiss notice"
                onClick={dismissWorkspaceNotice}
                className="rounded-lg p-1 text-amber-200/80 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          {workspaceLoading ? (
            <div className="flex min-h-[320px] items-center justify-center">
              <GlobalLoader
                mode="section"
                message="Restoring your active workspace..."
              />
            </div>
          ) : (
            <AnimatedOutlet key={location.pathname} />
          )}
        </main>
      </div>

      {/* Create Workspace Modal */}
      {createModalOpen && (
        <div className="nexora-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm">
          <div className="nexora-modal-panel nexora-glass-thick w-full max-w-md rounded-[24px] p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">
                Create New Workspace
              </h2>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/5 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateWorkspace} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300">
                  Workspace Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={newWsName}
                  onChange={(e) => setNewWsName(e.target.value)}
                  placeholder="e.g., Revenue Analytics"
                  className="mt-1.5 h-10 w-full rounded-lg border border-white/15 bg-white/[0.055] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  value={newWsDesc}
                  onChange={(e) => setNewWsDesc(e.target.value)}
                  placeholder="Purpose of this workspace"
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-white/[0.055] p-3 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500/50 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="rounded-lg border border-white/15 bg-white/[0.055] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingWs}
                  className="rounded-lg bg-[#10B981] px-5 py-2 text-xs font-semibold text-[#042F1E] hover:bg-[#34D399] disabled:opacity-60"
                >
                  {creatingWs ? (
                    <GlobalLoader mode="inline" size="sm" message="Creating..." />
                  ) : (
                    "Create Workspace"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Smart Search Command Palette */}
      <SmartSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Onboarding Welcome Modal & Interactive Tour Overlay */}
      <WelcomeOnboardingModal />
      <ProductTourOverlay />

      {/* Hold-to-Sign-Out Confirmation Modal */}
      <SignOutConfirmModal
        open={signOutModalOpen}
        onClose={() => setSignOutModalOpen(false)}
        onConfirm={confirmLogout}
        userEmail={user?.email}
      />
    </div>
  );
}

/**
 * Wraps the authenticated route outlet and automatically splits plain text-only
 * `h1` and `h2` headings word-by-word so every Control Room page animates slowly
 * word by word while cards stagger one by one.
 */
function AnimatedOutlet() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const splitHeadings = () => {
      const headings = root.querySelectorAll<HTMLElement>("h1, h2");
      headings.forEach((heading, headingIdx) => {
        if (heading.dataset.wordSplit === "true") return;
        // Skip headings already animated by <SlitRiseText /> or containing nested elements
        if (heading.querySelector(".nexora-slit-piece, .nexora-word-rise")) return;
        if (heading.children.length > 0) return;

        const raw = heading.textContent?.trim();
        if (!raw) return;

        const words = raw.split(/\s+/);
        if (words.length === 0) return;

        heading.dataset.wordSplit = "true";
        heading.setAttribute("aria-label", raw);
        heading.textContent = "";

        const baseDelay = heading.tagName === "H1" ? 40 : 120 + Math.min(headingIdx, 4) * 50;
        words.forEach((word, i) => {
          const mask = document.createElement("span");
          mask.className = "nexora-word-mask";
          mask.setAttribute("aria-hidden", "true");

          const inner = document.createElement("span");
          inner.className = "nexora-word-rise";
          inner.style.setProperty("--word-delay", `${baseDelay + i * 75}ms`);
          inner.textContent = word;

          mask.appendChild(inner);
          heading.appendChild(mask);
          if (i < words.length - 1) {
            heading.appendChild(document.createTextNode(" "));
          }
        });
      });
    };

    const rafId = window.requestAnimationFrame(splitHeadings);
    const lateTimer = window.setTimeout(splitHeadings, 450);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(lateTimer);
    };
  }, []);

  return (
    <div ref={containerRef} className="nexora-tab-enter">
      <Outlet />
    </div>
  );
}
