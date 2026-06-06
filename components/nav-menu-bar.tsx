"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence, type Variants, type Transition } from "framer-motion";
import {
  LayoutDashboard,
  Building2,
  ArrowLeftRight,
  Globe,
  FileCheck,
  Database,
  Clock,
  FlaskConical,
  Telescope,
  ChevronDown,
  ChevronRight,
  Activity,
  BarChart2,
} from "lucide-react";
import { cn } from "@/lib/utils";

type SubItem = {
  href:      string;
  label:     string;
  icon:      React.ComponentType<{ className?: string }>;
  children?: SubItem[];
};

type NavItem = {
  href:      string;
  label:     string;
  icon:      React.ComponentType<{ className?: string }>;
  match:     (p: string) => boolean;
  dropdown?: SubItem[];
};

const NAV_ITEMS: NavItem[] = [
  {
    href:  "/overzicht",
    label: "Overzicht",
    icon:  LayoutDashboard,
    match: (p) => p.startsWith("/overzicht"),
  },
  {
    href:  "/",
    label: "Bedrijven",
    icon:  Building2,
    match: (p) => p === "/" || p.startsWith("/company"),
  },
  {
    href:  "/compare",
    label: "Vergelijken",
    icon:  ArrowLeftRight,
    match: (p) => p.startsWith("/compare"),
  },
  {
    href:  "/nederland",
    label: "Nederland",
    icon:  Globe,
    match: (p) => p.startsWith("/nederland") || p.startsWith("/horizonscan") || p.startsWith("/doorlooptijden"),
    dropdown: [
      { href: "/nederland",     label: "Klinische studies", icon: FlaskConical },
      {
        href:  "/horizonscan",
        label: "Horizonscan",
        icon:  Telescope,
        children: [
          { href: "/horizonscan",           label: "Horizonscan",         icon: BarChart2  },
          { href: "/horizonscan/sluisdruk", label: "Sluisdruk monitor",   icon: Activity   },
        ],
      },
      { href: "/doorlooptijden", label: "Doorlooptijden", icon: Clock },
    ],
  },
  {
    href:  "/submissions",
    label: "Marktoegang",
    icon:  FileCheck,
    match: (p) => p.startsWith("/submissions"),
  },
  {
    href:  "/databronnen",
    label: "Databronnen",
    icon:  Database,
    match: (p) => p.startsWith("/databronnen"),
  },
];

const itemVariants: Variants = {
  initial: { rotateX: 0, opacity: 1 },
  hover:   { rotateX: -90, opacity: 0 },
};

const backVariants: Variants = {
  initial: { rotateX: 90, opacity: 0 },
  hover:   { rotateX: 0, opacity: 1 },
};

const sharedTransition: Transition = {
  type:      "spring",
  stiffness: 100,
  damping:   20,
  duration:  0.5,
};

export function NavMenuBar() {
  const pathname = usePathname();
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [openFlyout,   setOpenFlyout]   = useState<string | null>(null);

  function closeAll() {
    setOpenDropdown(null);
    setOpenFlyout(null);
  }

  return (
    <ul className="flex items-center gap-0.5">
      {NAV_ITEMS.map((item) => {
        const Icon     = item.icon;
        const isActive = item.match(pathname);
        const isOpen   = openDropdown === item.label;

        return (
          <li
            key={item.label}
            className="relative"
            onMouseEnter={() => item.dropdown && setOpenDropdown(item.label)}
            onMouseLeave={closeAll}
          >
            <Link
              href={item.href}
              className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vig-orange/50 rounded-xl"
            >
              <motion.div
                className="relative rounded-xl"
                style={{ perspective: "600px" }}
                whileHover="hover"
                initial="initial"
              >
                {/* Active indicator */}
                {isActive && (
                  <span className="absolute inset-0 rounded-xl bg-vig-orange" />
                )}

                {/* Front face */}
                <motion.div
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 relative z-10 rounded-xl text-sm font-semibold select-none",
                    isActive ? "text-white" : "text-vig-navy/60 dark:text-zinc-400",
                  )}
                  variants={itemVariants}
                  transition={sharedTransition}
                  style={{ transformStyle: "preserve-3d", transformOrigin: "center bottom" }}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  {item.label}
                  {item.dropdown && (
                    <ChevronDown className={cn(
                      "h-3 w-3 shrink-0 transition-transform duration-200",
                      isOpen && "rotate-180",
                    )} />
                  )}
                </motion.div>

                {/* Back face */}
                <motion.div
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 absolute inset-0 z-10 rounded-xl text-sm font-semibold select-none",
                    isActive ? "text-white" : "text-vig-navy dark:text-zinc-100",
                  )}
                  variants={backVariants}
                  transition={sharedTransition}
                  style={{
                    transformStyle:  "preserve-3d",
                    transformOrigin: "center top",
                    rotateX:         90,
                  }}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  {item.label}
                  {item.dropdown && (
                    <ChevronDown className="h-3 w-3 shrink-0" />
                  )}
                </motion.div>
              </motion.div>
            </Link>

            {/* Dropdown panel */}
            {item.dropdown && (
              <AnimatePresence>
                {isOpen && (
                  <motion.div
                    className="absolute left-0 top-full z-50 pt-2"
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={{ type: "spring", stiffness: 400, damping: 28 }}
                  >
                    <div className="min-w-[188px] overflow-visible rounded-xl border border-zinc-200/80 bg-white shadow-lg dark:border-zinc-700/60 dark:bg-zinc-900">
                      {item.dropdown.map((sub) => {
                        const SubIcon    = sub.icon;
                        const subActive  = pathname.startsWith(sub.href);
                        const hasFlyout  = !!sub.children?.length;
                        const flyoutOpen = openFlyout === sub.label;

                        return (
                          <div
                            key={sub.href}
                            className="relative"
                            onMouseEnter={() => setOpenFlyout(hasFlyout ? sub.label : null)}
                            onMouseLeave={(e) => {
                              const related = e.relatedTarget as Node | null;
                              if (!related || !e.currentTarget.contains(related)) {
                                setOpenFlyout(null);
                              }
                            }}
                          >
                            <Link
                              href={sub.href}
                              className={cn(
                                "flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium transition-colors",
                                subActive
                                  ? "bg-orange-50 text-vig-orange dark:bg-vig-orange/10 dark:text-vig-orange"
                                  : "text-zinc-600 hover:bg-zinc-50 hover:text-vig-navy dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100",
                              )}
                            >
                              <SubIcon className="h-3.5 w-3.5 shrink-0" />
                              {sub.label}
                              {hasFlyout && (
                                <ChevronRight className={cn(
                                  "ml-auto h-3 w-3 transition-colors",
                                  flyoutOpen ? "text-vig-orange" : "text-zinc-300",
                                )} />
                              )}
                            </Link>

                            {/* Flyout panel */}
                            {hasFlyout && (
                              <AnimatePresence>
                                {flyoutOpen && (
                                  <motion.div
                                    className="absolute left-full top-0 z-50"
                                    initial={{ opacity: 0, x: -6, scale: 0.97 }}
                                    animate={{ opacity: 1, x: 0, scale: 1 }}
                                    exit={{ opacity: 0, x: -6, scale: 0.97 }}
                                    transition={{ type: "spring", stiffness: 400, damping: 28 }}
                                  >
                                    <div className="ml-1.5 min-w-[200px] overflow-hidden rounded-xl border border-zinc-200/80 bg-white shadow-lg dark:border-zinc-700/60 dark:bg-zinc-900">
                                      {sub.children!.map((child) => {
                                        const ChildIcon    = child.icon;
                                        const childActive  = pathname === child.href ||
                                          (child.href !== "/horizonscan" && pathname.startsWith(child.href));
                                        return (
                                          <Link
                                            key={child.href}
                                            href={child.href}
                                            className={cn(
                                              "flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium transition-colors",
                                              childActive
                                                ? "bg-orange-50 text-vig-orange dark:bg-vig-orange/10 dark:text-vig-orange"
                                                : "text-zinc-600 hover:bg-zinc-50 hover:text-vig-navy dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100",
                                            )}
                                          >
                                            <ChildIcon className="h-3.5 w-3.5 shrink-0" />
                                            {child.label}
                                          </Link>
                                        );
                                      })}
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            )}
          </li>
        );
      })}
    </ul>
  );
}
