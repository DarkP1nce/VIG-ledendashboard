"use client";

import { motion } from "framer-motion";
import { ArrowRight, TrendingUp, Database, Microscope, FlaskConical, Globe, BarChart3, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

const GRADIENTS = {
  blue:   "from-sky-50 via-sky-50 to-blue-100/80",
  orange: "from-orange-50 via-orange-50 to-amber-100/80",
  purple: "from-purple-50 via-purple-50 to-violet-100/80",
  green:  "from-emerald-50 via-emerald-50 to-teal-100/80",
  rose:   "from-rose-50 via-rose-50 to-pink-100/80",
} as const;

const ICON_COLORS = {
  blue:   "text-blue-200",
  orange: "text-orange-200",
  purple: "text-purple-200",
  green:  "text-emerald-200",
  rose:   "text-rose-200",
} as const;

const ICONS = {
  trending:   TrendingUp,
  database:   Database,
  microscope: Microscope,
  flask:      FlaskConical,
  globe:      Globe,
  bar:        BarChart3,
  sun:        Sun,
} as const;

export type GradientCardIcon = keyof typeof ICONS;

interface GradientCardProps {
  badge: string;
  badgeColor: string;
  title: string;
  description: React.ReactNode;
  ctaText?: string;
  ctaHref?: string;
  ctaExternal?: boolean;
  icon: GradientCardIcon;
  gradient: keyof typeof GRADIENTS;
  className?: string;
}

export function GradientCard({
  badge,
  badgeColor,
  title,
  description,
  ctaText,
  ctaHref,
  ctaExternal,
  icon,
  gradient,
  className,
}: GradientCardProps) {
  const Icon = ICONS[icon];
  return (
    <motion.div
      initial="rest"
      whileHover="hover"
      animate="rest"
      variants={{ rest: { y: 0, scale: 1 }, hover: { y: -5, scale: 1.02 } }}
      transition={{ type: "spring", stiffness: 340, damping: 26 }}
      className="h-full"
    >
      <div
        className={cn(
          "relative flex h-full flex-col justify-between overflow-hidden rounded-2xl p-7 shadow-sm transition-shadow duration-300 hover:shadow-lg",
          "bg-gradient-to-br",
          GRADIENTS[gradient],
          className,
        )}
      >
        {/* Decorative icon */}
        <Icon
          className={cn(
            "pointer-events-none absolute -bottom-5 -right-5 h-40 w-40 rotate-[-10deg]",
            ICON_COLORS[gradient],
          )}
          strokeWidth={1}
        />

        <div className="relative z-10 flex h-full flex-col">
          {/* Badge */}
          <div className="mb-5 inline-flex w-fit items-center gap-2 rounded-full bg-white/70 px-3 py-1 text-sm font-medium text-zinc-700 backdrop-blur-sm">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: badgeColor }} />
            {badge}
          </div>

          {/* Title + description */}
          <div className="flex-grow">
            <h3 className="text-2xl font-bold tracking-tight text-zinc-900">{title}</h3>
            <p className="mt-2 max-w-[22ch] text-sm leading-relaxed text-zinc-600">{description}</p>
          </div>

          {/* CTA */}
          {ctaText && ctaHref && (
            <a
              href={ctaHref}
              {...(ctaExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="group mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-800"
            >
              {ctaText}
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </a>
          )}
        </div>
      </div>
    </motion.div>
  );
}
