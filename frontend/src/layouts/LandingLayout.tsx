import { useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { MagneticDotGrid } from "@/components/effects/MagneticDotGrid";
import { AuroraBackground } from "@/components/effects/AuroraBackground";
import { AntiMetalButton } from "@/components/ui/AntiMetalButton";
import { ArrowFillButton } from "@/components/ui/ArrowFillButton";
import { ExpandableAuthTrigger } from "@/components/ui/ExpandableAuthTrigger";
import {
  AuthCard,
  type AuthMode,
  type AuthValues,
} from "@/components/ui/AuthCard";
import { BrandLogo } from "@/components/ui/BrandLogo";
import {
  ExpandableScreen,
  ExpandableScreenContent,
  ExpandableScreenTrigger,
} from "@/components/ui/expandable-screen";
import { HoverBorderGradient } from "@/components/ui/hover-border-gradient";
import {
  MobileNav,
  MobileNavHeader,
  MobileNavMenu,
  MobileNavToggle,
  NavBody,
  NavItems,
  Navbar,
} from "@/components/ui/resizable-navbar";
import { useAuth } from "@/context/AuthContext";

interface LandingLayoutProps {
  children: ReactNode;
}

const navLinks = [
  { label: "Product", to: "/#workflows", isAnchor: true },
  { label: "Features", to: "/#capabilities", isAnchor: true },
  { label: "Pricing", to: "/pricing", isAnchor: false },
  { label: "About", to: "/about", isAnchor: false },
  { label: "Documentation", to: "/docs", isAnchor: false },
];

export function LandingLayout({ children }: LandingLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loginExpanded, setLoginExpanded] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, login, register } = useAuth();

  const handleAuthSubmit = async (
    mode: AuthMode,
    values: AuthValues
  ): Promise<string | void> => {
    try {
      if (mode === "sign-in") {
        await login({ email: values.email, password: values.password });
      } else {
        await register({
          full_name: values.name || values.email.split("@")[0],
          email: values.email,
          password: values.password,
        });
      }
      setLoginExpanded(false);
      navigate("/app", { replace: true });
    } catch (err: unknown) {
      return (
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail ||
        (mode === "sign-in"
          ? "Invalid email or password"
          : "Registration failed")
      );
    }
  };

  return (
    <ExpandableScreen
      layoutId="nexora-login-expandable-screen"
      expanded={loginExpanded}
      onExpandChange={setLoginExpanded}
      triggerRadius="12px"
      contentRadius="24px"
      animationDuration={0.34}
    >
      <div className="nexora-wallpaper min-h-screen overflow-x-clip text-white">
        <AuroraBackground opacity={0.34} />
        <MagneticDotGrid />
      <Navbar>
        {/* Desktop Resizable Floating Navbar */}
        <NavBody>
          <div className="relative z-20 flex items-center">
            <BrandLogo to="/" size="md" />
          </div>

          <NavItems
            activePath={location.pathname}
            items={navLinks.map((item) => ({
              name: item.label,
              link:
                item.isAnchor && location.pathname === "/"
                  ? item.to.replace("/", "")
                  : item.to,
            }))}
          />

          <div className="relative z-20 flex items-center gap-3">
            {!isAuthenticated && (
              <ExpandableScreenTrigger>
                <HoverBorderGradient
                  as="div"
                  containerClassName="rounded-xl"
                  className="bg-[#0c1216] px-4 py-2 text-sm font-medium text-slate-100 transition-colors hover:text-white"
                >
                  Login
                </HoverBorderGradient>
              </ExpandableScreenTrigger>
            )}
            <ExpandableAuthTrigger
              layoutId="navbar-get-started-screen"
              defaultMode="sign-up"
              triggerRadius="9999px"
            >
              <AntiMetalButton
                to={isAuthenticated ? "/app" : "/register"}
                label={isAuthenticated ? "Control Room" : "Get Started"}
                accentFrom="#34D399"
                accentTo="#10B981"
                dotColor="#032218"
              />
            </ExpandableAuthTrigger>
          </div>
        </NavBody>

        {/* Mobile Resizable Navbar */}
        <MobileNav>
          <MobileNavHeader>
            <BrandLogo to="/" size="sm" />
            <MobileNavToggle
              isOpen={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
            />
          </MobileNavHeader>

          <MobileNavMenu
            isOpen={mobileOpen}
            onClose={() => setMobileOpen(false)}
          >
            <nav className="flex w-full flex-col gap-2">
              {navLinks.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-slate-200 hover:bg-white/5 hover:text-emerald-400"
                >
                  {item.label}
                </Link>
              ))}
              <div className="mt-2 flex flex-col gap-2 border-t border-white/10 pt-3">
                {!isAuthenticated && (
                  <HoverBorderGradient
                    as="button"
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      setLoginExpanded(true);
                    }}
                    containerClassName="w-full rounded-xl"
                    className="w-full bg-[#0c1216] py-2.5 text-center text-sm font-medium text-white"
                  >
                    Login
                  </HoverBorderGradient>
                )}
                <ExpandableAuthTrigger
                  layoutId="mobile-get-started-screen"
                  defaultMode="sign-up"
                  triggerRadius="9999px"
                  className="w-full"
                  onBeforeOpen={() => setMobileOpen(false)}
                >
                  <ArrowFillButton
                    btnText={isAuthenticated ? "Control Room" : "Get Started"}
                    to={isAuthenticated ? "/app" : "/register"}
                    className="w-full justify-center"
                  />
                </ExpandableAuthTrigger>
              </div>
            </nav>
          </MobileNavMenu>
        </MobileNav>
      </Navbar>

      <main
        key={location.pathname}
        className={`nexora-page-enter ${location.pathname === "/" ? "" : "pt-[68px]"}`}
      >
        {children}
      </main>

      <footer className="border-t border-white/10 bg-[#05080F] py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
            <div className="md:col-span-1">
              <BrandLogo to="/" size="sm" />
              <p className="mt-3 text-sm leading-relaxed text-slate-400">
                Intelligent Data Analytics &amp; Engineering Platform. Transform
                raw data into actionable intelligence.
              </p>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Product
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-300">
                <li>
                  <Link to="/#workflows" className="hover:text-emerald-400">
                    Workflows
                  </Link>
                </li>
                <li>
                  <Link to="/#capabilities" className="hover:text-emerald-400">
                    Features
                  </Link>
                </li>
                <li>
                  <Link to="/pricing" className="hover:text-emerald-400">
                    Pricing
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="hover:text-emerald-400">
                    About
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Resources
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-300">
                <li>
                  <Link to="/docs" className="hover:text-emerald-400">
                    Documentation
                  </Link>
                </li>
                <li>
                  <Link
                    to="/docs/getting-started"
                    className="hover:text-emerald-400"
                  >
                    Getting Started
                  </Link>
                </li>
                <li>
                  <Link
                    to="/docs/pipeline-builder"
                    className="hover:text-emerald-400"
                  >
                    Pipeline Guide
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Access
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-300">
                <li>
                  <Link to="/register" className="hover:text-emerald-400">
                    Get Started
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="hover:text-emerald-400">
                    Login
                  </Link>
                </li>
                <li>
                  <Link to="/forgot-password" className="hover:text-emerald-400">
                    Password Recovery
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 text-xs text-slate-500 sm:flex-row sm:flex-wrap">
            <p>© {new Date().getFullYear()} NEXORA Platform. All rights reserved.</p>
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
              <span>Built by Saurabh Gohil</span>
              <span aria-hidden="true" className="text-white/20">
                •
              </span>
              <a
                href="https://portfolio-saurabh-1410.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-400 transition-colors hover:text-emerald-400"
              >
                My Portfolio ↗
              </a>
            </div>
            <p>Intelligent Data Analytics &amp; Engineering Platform</p>
          </div>
        </div>
      </footer>
      <ExpandableScreenContent className="border-emerald-400/20">
        <div className="relative z-10 mx-auto flex w-full flex-col items-center gap-8 p-6 sm:p-10 lg:flex-row lg:gap-14 lg:p-14">
          <div className="flex w-full flex-1 flex-col justify-center">
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-emerald-200/80">
              Control Room
            </span>
            <h2 className="mt-4 text-4xl font-semibold leading-[1.06] tracking-[-0.03em] text-white sm:text-5xl">
              Welcome back.
            </h2>
            <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-emerald-50/75">
              Resume your workspaces, active pipelines, and analytical models
              with zero interruption.
            </p>
            <div className="mt-8 grid max-w-sm grid-cols-3 gap-4 border-t border-emerald-200/20 pt-6">
              <div>
                <p className="text-xs font-semibold text-white">Pipelines</p>
                <p className="mt-0.5 font-mono text-[11px] text-emerald-200/70">
                  Automated
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-white">Security</p>
                <p className="mt-0.5 font-mono text-[11px] text-emerald-200/70">
                  Role-Based
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-white">Models</p>
                <p className="mt-0.5 font-mono text-[11px] text-emerald-200/70">
                  Leak-Free
                </p>
              </div>
            </div>
          </div>

          <div className="flex w-full flex-1 justify-center lg:justify-end">
            <AuthCard
              defaultMode="sign-in"
              brand={<BrandLogo to={null} size="md" />}
              onSubmit={handleAuthSubmit}
            />
          </div>
        </div>
      </ExpandableScreenContent>
    </div>
    </ExpandableScreen>
  );
}
