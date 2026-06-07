"use client";

import { useState, useEffect, useRef } from "react";
import { Search, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useGlobalSearch } from "./global-search-context";

interface Suggestion {
  inn_naam:  string;
  merknamen: string[];
  fabrikant: string | null;
  domein:    string | null;
}

export function DrugSearchBar() {
  const [query,       setQuery]       = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading,     setLoading]     = useState(false);
  const [open,        setOpen]        = useState(false);
  const [activeIdx,   setActiveIdx]   = useState(-1);

  const inputRef    = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const { openPanel } = useGlobalSearch();

  // Debounced fetch
  useEffect(() => {
    if (query.length < 2) { setSuggestions([]); setOpen(false); return; }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res  = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
        const data = await res.json() as Suggestion[];
        setSuggestions(data);
        setOpen(data.length > 0);
        setActiveIdx(-1);
      } catch { setSuggestions([]); }
      finally  { setLoading(false); }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  // Click outside
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  function select(s: Suggestion) {
    setQuery("");
    setOpen(false);
    openPanel(s.inn_naam);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setOpen(false);
      setQuery("");
      inputRef.current?.blur();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, -1));
    } else if (e.key === "Enter" && activeIdx >= 0 && suggestions[activeIdx]) {
      select(suggestions[activeIdx]);
    }
  }

  // Highlight matching part in label
  function highlight(text: string) {
    if (!query || query.length < 2) return text;
    const idx = text.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <mark className="bg-vig-orange/15 text-vig-navy rounded">{text.slice(idx, idx + query.length)}</mark>
        {text.slice(idx + query.length)}
      </>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      {/* Input */}
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-zinc-400" />
        {loading && (
          <Loader2 className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 animate-spin text-zinc-400" />
        )}
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          placeholder="Zoek op stofnaam, merknaam of code"
          className="h-8 w-full rounded-full border border-zinc-200/80 bg-zinc-50/80 pl-8 pr-8 text-xs text-zinc-700 placeholder-zinc-400 outline-none transition-all focus:border-vig-navy/30 focus:bg-white focus:ring-2 focus:ring-vig-navy/10 dark:border-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-200 dark:placeholder-zinc-500 dark:focus:border-zinc-500 dark:focus:bg-zinc-800"
        />
      </div>

      {/* Dropdown */}
      <AnimatePresence>
        {open && suggestions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -6 }}
            transition={{ duration: 0.13, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="absolute right-0 top-full z-[200] mt-2 w-[340px] origin-top-right overflow-hidden rounded-2xl border border-zinc-200/70 bg-white/95 py-1.5 shadow-2xl shadow-zinc-900/15 backdrop-blur-xl dark:border-zinc-700/60 dark:bg-zinc-900/98"
          >
            {suggestions.map((s, i) => (
              <button
                key={s.inn_naam}
                type="button"
                onMouseEnter={() => setActiveIdx(i)}
                onClick={() => select(s)}
                className={cn(
                  "flex w-full flex-col gap-0.5 px-4 py-2.5 text-left transition-colors",
                  i === activeIdx
                    ? "bg-zinc-50 dark:bg-zinc-800/60"
                    : "hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40",
                )}
              >
                <span className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
                  {highlight(s.inn_naam)}
                </span>
                <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                  {s.merknamen.length > 0 && (
                    <span>{highlight(s.merknamen[0])}</span>
                  )}
                  {s.merknamen.length > 0 && s.domein && (
                    <span className="h-1 w-1 rounded-full bg-zinc-300 dark:bg-zinc-600" />
                  )}
                  {s.domein && <span>{s.domein}</span>}
                  {s.fabrikant && (
                    <>
                      <span className="h-1 w-1 rounded-full bg-zinc-300 dark:bg-zinc-600" />
                      <span>{s.fabrikant}</span>
                    </>
                  )}
                </div>
              </button>
            ))}
            <div className="border-t border-zinc-100 px-4 py-1.5 dark:border-white/5">
              <p className="text-[10px] text-zinc-400">
                ↑↓ navigeren · Enter kiezen · Esc sluiten
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
