"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, type Variants, type Transition } from "framer-motion";
import {
  LayoutDashboard,
  Building2,
  ArrowLeftRight,
  Globe,
  FileCheck,
  Database,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  {
    href: "/overzicht",
    label: "Overzicht",
    icon: LayoutDashboard,
    match: (p: string) => p.startsWith("/overzicht"),
  },
  {
    href: "/",
    label: "Bedrijven",
    icon: Building2,
    match: (p: string) => p === "/" || p.startsWith("/company"),
  },
  {
    href: "/compare",
    label: "Vergelijken",
    icon: ArrowLeftRight,
    match: (p: string) => p.startsWith("/compare"),
  },
  {
    href: "/nederland",
    label: "Nederland",
    icon: Globe,
    match: (p: string) => p.startsWith("/nederland"),
  },
  {
    href: "/submissions",
    label: "Marktoegang",
    icon: FileCheck,
    match: (p: string) => p.startsWith("/submissions"),
  },
  {
    href: "/databronnen",
    label: "Databronnen",
    icon: Database,
    match: (p: string) => p.startsWith("/databronnen"),
  },
] as const;

const itemVariants: Variants = {
  initial: { rotateX: 0, opacity: 1 },
  hover:   { rotateX: -90, opacity: 0 },
};

const backVariants: Variants = {
  initial: { rotateX: 90, opacity: 0 },
  hover:   { rotateX: 0, opacity: 1 },
};


const sharedTransition: Transition = {
  type: "spring",
  stiffness: 100,
  damping: 20,
  duration: 0.5,
};

export function NavMenuBar() {
  const pathname = usePathname();

  return (
    <ul className="flex items-center gap-0.5">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = item.match(pathname);

        return (
          <li key={item.label}>
            <Link href={item.href} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vig-orange/50 rounded-xl">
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
                    isActive
                      ? "text-white"
                      : "text-vig-navy/60 dark:text-zinc-400",
                  )}
                  variants={itemVariants}
                  transition={sharedTransition}
                  style={{ transformStyle: "preserve-3d", transformOrigin: "center bottom" }}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  {item.label}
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
                    transformStyle: "preserve-3d",
                    transformOrigin: "center top",
                    rotateX: 90,
                  }}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  {item.label}
                </motion.div>
              </motion.div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
