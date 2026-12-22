"use client";
import { Menu, X } from "lucide-react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useMotionValueEvent,
  useScroll,
} from "motion/react";
import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { cn } from "@/utils/cn";

interface NavbarProps {
  children: React.ReactNode;
  className?: string;
}

interface NavBodyProps {
  children: React.ReactNode;
  className?: string;
  visible?: boolean;
}

interface NavItemsProps {
  items: {
    name: string;
    link: string;
  }[];
  className?: string;
  onItemClick?: () => void;
  activePath?: string;
}

interface MobileNavProps {
  children: React.ReactNode;
  className?: string;
  visible?: boolean;
}

interface MobileNavHeaderProps {
  children: React.ReactNode;
  className?: string;
}

interface MobileNavMenuProps {
  children: React.ReactNode;
  className?: string;
  isOpen: boolean;
  onClose?: () => void;
}

export const Navbar = ({ children, className }: NavbarProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollY } = useScroll();
  const [visible, setVisible] = useState<boolean>(() =>
    typeof window !== "undefined"
      ? (window.scrollY || document.documentElement.scrollTop || 0) > 60
      : false
  );

  useMotionValueEvent(scrollY, "change", (latest) => {
    setVisible(latest > 60);
  });

  useEffect(() => {
    const syncScroll = () => {
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      setVisible(y > 60);
    };
    syncScroll();
    window.addEventListener("scroll", syncScroll, { passive: true });
    return () => window.removeEventListener("scroll", syncScroll);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        ref={ref}
        className={cn("fixed inset-x-0 top-0 z-50 w-full", className)}
      >
        {React.Children.map(children, (child) =>
          React.isValidElement(child)
            ? React.cloneElement(
                child as React.ReactElement<{ visible?: boolean }>,
                { visible }
              )
            : child
        )}
      </motion.div>
    </MotionConfig>
  );
};

export const NavBody = ({ children, className, visible }: NavBodyProps) => {
  return (
    <motion.div
      initial={false}
      animate={{
        backdropFilter: visible ? "blur(18px)" : "none",
        boxShadow: visible
          ? "0 0 24px rgba(0, 0, 0, 0.4), 0 1px 1px rgba(0, 0, 0, 0.28), 0 0 0 1px rgba(255, 255, 255, 0.14), 0 16px 48px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.12)"
          : "none",
        width: visible ? "62%" : "100%",
        y: visible ? 14 : 0,
      }}
      transition={{
        type: "spring",
        stiffness: 180,
        damping: 28,
        mass: 0.9,
      }}
      style={{
        minWidth: "780px",
      }}
      className={cn(
        "relative z-[60] mx-auto hidden h-[68px] w-full max-w-7xl flex-row items-center justify-between self-start rounded-full bg-transparent px-5 py-2 transition-colors duration-300 lg:flex",
        visible && "bg-[#0c1216]/85",
        className
      )}
    >
      {children}
    </motion.div>
  );
};

export const NavItems = ({
  items,
  className,
  onItemClick,
  activePath,
}: NavItemsProps) => {
  const [hovered, setHovered] = useState<number | null>(null);

  return (
    <motion.div
      onMouseLeave={() => setHovered(null)}
      className={cn(
        "pointer-events-none absolute inset-0 hidden flex-1 flex-row items-center justify-center space-x-1 text-sm font-medium lg:flex",
        className
      )}
    >
      {items.map((item, idx) => {
        const isActive =
          activePath !== undefined &&
          !item.link.startsWith("/#") &&
          !item.link.startsWith("#") &&
          (activePath === item.link ||
            (item.link === "/docs" && activePath.startsWith("/docs")));
        const isHashOnly = item.link.startsWith("#");

        const content = (
          <>
            {hovered === idx && (
              <motion.div
                layoutId="nexora-nav-hovered"
                transition={{ type: "spring", stiffness: 360, damping: 32 }}
                className="absolute inset-0 h-full w-full rounded-full bg-white/[0.09]"
              />
            )}
            <span
              className={cn(
                "relative z-20 transition-colors",
                isActive ? "text-emerald-400" : "text-slate-300 hover:text-white"
              )}
            >
              {item.name}
            </span>
          </>
        );

        if (isHashOnly) {
          return (
            <a
              key={`link-${idx}`}
              href={item.link}
              onMouseEnter={() => setHovered(idx)}
              onClick={onItemClick}
              className="pointer-events-auto relative px-3.5 py-2"
            >
              {content}
            </a>
          );
        }

        return (
          <Link
            key={`link-${idx}`}
            to={item.link}
            onMouseEnter={() => setHovered(idx)}
            onClick={onItemClick}
            className="pointer-events-auto relative px-3.5 py-2"
          >
            {content}
          </Link>
        );
      })}
    </motion.div>
  );
};

export const MobileNav = ({ children, className, visible }: MobileNavProps) => {
  return (
    <motion.div
      initial={false}
      animate={{
        backdropFilter: visible ? "blur(16px)" : "none",
        boxShadow: visible
          ? "0 0 24px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(255, 255, 255, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.1)"
          : "none",
        width: visible ? "92%" : "100%",
        paddingRight: visible ? "14px" : "16px",
        paddingLeft: visible ? "14px" : "16px",
        borderRadius: visible ? "18px" : "0px",
        y: visible ? 10 : 0,
      }}
      transition={{
        type: "spring",
        stiffness: 180,
        damping: 28,
        mass: 0.9,
      }}
      className={cn(
        "relative z-50 mx-auto flex w-full max-w-[calc(100vw-1rem)] flex-col items-center justify-between bg-transparent py-3 lg:hidden",
        visible && "bg-[#0c1216]/85",
        className
      )}
    >
      {children}
    </motion.div>
  );
};

export const MobileNavHeader = ({
  children,
  className,
}: MobileNavHeaderProps) => {
  return (
    <div
      className={cn(
        "flex w-full flex-row items-center justify-between",
        className
      )}
    >
      {children}
    </div>
  );
};

export const MobileNavMenu = ({
  children,
  className,
  isOpen,
}: MobileNavMenuProps) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className={cn(
            "nexora-glass-thick absolute inset-x-0 top-16 z-50 flex w-full flex-col items-start justify-start gap-3 rounded-2xl border border-white/10 px-4 py-6",
            className
          )}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const MobileNavToggle = ({
  isOpen,
  onClick,
}: {
  isOpen: boolean;
  onClick: () => void;
}) => {
  return (
    <button
      type="button"
      aria-label={isOpen ? "Close menu" : "Open menu"}
      aria-expanded={isOpen}
      onClick={onClick}
      className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.055] text-slate-200 transition-colors hover:border-emerald-400/40 hover:text-white"
    >
      {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
    </button>
  );
};

export const NavbarLogo = () => {
  return (
    <Link
      to="/"
      className="relative z-20 mr-4 flex items-center space-x-2 px-2 py-1 text-sm font-normal text-white"
    >
      <img
        src="/media/nexora-logo.png"
        alt="NEXORA logo"
        className="h-7 w-auto object-contain"
      />
      <img
        src="/media/nexora-wordmark.png"
        alt="NEXORA"
        className="h-3 w-auto object-contain"
      />
    </Link>
  );
};

export const NavbarButton = ({
  href,
  as: Tag = "a",
  children,
  className,
  variant = "primary",
  ...props
}: {
  href?: string;
  as?: React.ElementType;
  children: React.ReactNode;
  className?: string;
  variant?: "primary" | "secondary" | "dark" | "gradient";
} & (
  | React.ComponentPropsWithoutRef<"a">
  | React.ComponentPropsWithoutRef<"button">
)) => {
  const baseStyles =
    "px-4 py-2 rounded-xl text-sm font-semibold relative cursor-pointer hover:-translate-y-0.5 transition duration-200 inline-block text-center";

  const variantStyles = {
    primary: "bg-[#10B981] text-[#032218] hover:bg-[#34D399]",
    secondary: "bg-transparent text-slate-200 hover:text-white",
    dark: "bg-[#0c1216] text-white border border-white/15",
    gradient:
      "bg-gradient-to-b from-emerald-400 to-teal-600 text-[#032218] shadow-[0px_2px_0px_0px_rgba(255,255,255,0.25)_inset]",
  };

  return (
    <Tag
      href={href || undefined}
      className={cn(baseStyles, variantStyles[variant], className)}
      {...props}
    >
      {children}
    </Tag>
  );
};
