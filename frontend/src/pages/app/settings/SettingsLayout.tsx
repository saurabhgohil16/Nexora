import {
  Bell,
  Building2,
  Lock,
  Sliders,
  User,
  UserCog,
} from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";

const SETTINGS_NAV = [
  {
    to: "/app/settings/profile",
    label: "Profile",
    description: "Name, avatar, and public details",
    icon: User,
  },
  {
    to: "/app/settings/security",
    label: "Security",
    description: "Password and active sessions",
    icon: Lock,
  },
  {
    to: "/app/settings/preferences",
    label: "Preferences",
    description: "Default workspace and layout",
    icon: Sliders,
  },
  {
    to: "/app/settings/notifications",
    label: "Notifications",
    description: "In-app alert categories",
    icon: Bell,
  },
  {
    to: "/app/settings/workspace",
    label: "Workspace",
    description: "Details, members, and roles",
    icon: Building2,
  },
  {
    to: "/app/settings/account",
    label: "Account",
    description: "Status and account deletion",
    icon: UserCog,
  },
];

export function SettingsLayout() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage your NEXORA profile, security, preferences, notifications, and workspace configuration.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <nav
            aria-label="Settings navigation"
            className="nexora-glass flex flex-row gap-1 overflow-x-auto rounded-[22px] p-2.5 lg:flex-col"
          >
            {SETTINGS_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors shrink-0 lg:shrink ${
                      isActive
                        ? "bg-emerald-500/15 text-emerald-300 font-medium"
                        : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <div className="min-w-0">
                    <div className="truncate">{item.label}</div>
                    <div className="hidden text-xs font-normal text-slate-400 lg:block truncate">
                      {item.description}
                    </div>
                  </div>
                </NavLink>
              );
            })}
          </nav>
        </aside>

        <div className="lg:col-span-9 min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
