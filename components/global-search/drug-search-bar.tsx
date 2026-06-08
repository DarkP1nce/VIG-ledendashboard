"use client";

import { useState, useEffect, useRef } from "react";
import { Search, Loader2, Clock, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useGlobalSearch } from "./global-search-context";

interface Suggestion {
  inn_naam:  string;
  merknamen: string[];
  fabrikant: string | null;
  domein:    string | null;
}

// ── localStorage history ──────────────────────────────────────────────────────

const HISTORY_KEY = "drug-search-history";
const MAX_HISTORY = 5;

function readHistory(): Suggestion[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]"); }
  catch { return []; }
}

function writeHistory(items: Suggestion[]) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
}

// ── Component ─────────────────────────────────────────────────────────────────

export function DrugSearchBar() {
  const [isExpanded,   setIsExpanded]   = useState(false);
  const [query,        setQuery]        = useState("");
  const [suggestions,  setSuggestions]  = useState<Suggestion[]>([]);
  const [history,      setHistory]      = useState<Suggestion[]>([]);
  const [loading,      setLoading]      = useState(false);
  const [open,         setOpen]         = useState(false);
  const [activeIdx,    setActiveIdx]    = useState(-1);

  const inputRef     = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const { openPanel } = useGlobalSearch();

  useEffect(() => { setHistory(readHistory()); }, []);

  // Debounced fetch
  useEffect(() => {
    if (query.length < 2) {
      setSuggestions([]);
      setActiveIdx(-1);
      setOpen(false);
      return;
    }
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

  // Click outside → collapse
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setIsExpanded(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // ── History helpers ──────────────────────────────────────────────────────────

  function pushHistory(s: Suggestion) {
    const next = [s, ...history.filter((h) => h.inn_naam !== s.inn_naam)].slice(0, MAX_HISTORY);
    setHistory(next);
    writeHistory(next);
  }

  function removeFromHistory(inn_naam: string, e: React.MouseEvent) {
    e.stopPropagation();
    const next = history.filter((h) => h.inn_naam !== inn_naam);
    setHistory(next);
    writeHistory(next);
    if (next.length === 0) setOpen(false);
  }

  function clearHistory() {
    setHistory([]);
    localStorage.removeItem(HISTORY_KEY);
    setOpen(false);
  }

  // ── Selection ────────────────────────────────────────────────────────────────

  function select(s: Suggestion) {
    setQuery("");
    setOpen(false);
    pushHistory(s);
    openPanel(s.inn_naam);
  }

  function selectHistory(h: Suggestion) {
    setOpen(false);
    pushHistory(h);
    openPanel(h.inn_naam);
  }

  // ── Keyboard nav ─────────────────────────────────────────────────────────────

  const showHistory     = open && query.length < 2 && history.length > 0;
  const showSuggestions = open && suggestions.length > 0;
  const activeList      = showHistory ? history : suggestions;

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setOpen(false);
      setQuery("");
      setIsExpanded(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, activeList.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, -1));
    } else if (e.key === "Enter" && activeIdx >= 0 && activeList[activeIdx]) {
      showHistory ? selectHistory(activeList[activeIdx]) : select(activeList[activeIdx]);
    }
  }

  function onFocus() {
    if (query.length < 2 && history.length > 0) setOpen(true);
    else if (suggestions.length > 0) setOpen(true);
  }

  function handleCollapse() {
    setIsExpanded(false);
    setQuery("");
    setOpen(false);
  }

  // ── Highlight ────────────────────────────────────────────────────────────────

  function highlight(text: string) {
    if (!query || query.length < 2) return text;
    const idx = text.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <mark className="rounded bg-vig-orange/15 text-vig-navy">{text.slice(idx, idx + query.length)}</mark>
        {text.slice(idx + query.length)}
      </>
    );
  }

  const dropdownVisible = showHistory || showSuggestions;

  return (
    <div ref={containerRef} className="relative flex items-center justify-end">
      <AnimatePresence mode="wait">
        {!isExpanded ? (
          <motion.button
            key="icon"
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            type="button"
            onClick={() => {
              setIsExpanded(true);
              setTimeout(() => inputRef.current?.focus(), 50);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200/80 bg-zinc-50/80 text-zinc-500 transition-colors hover:bg-white hover:text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            <Search className="h-3.5 w-3.5" />
          </motion.button>
        ) : (
          <motion.div
            key="input"
            initial={{ width: 32, opacity: 0 }}
            animate={{ width: 224, opacity: 1 }}
            exit={{ width: 32, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="relative"
          >
            <div className="relative flex items-center overflow-hidden rounded-full border border-zinc-200/80 bg-zinc-50/80 dark:border-zinc-700 dark:bg-zinc-800/60">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 shrink-0 text-zinc-400" />
              {loading && (
                <Loader2 className="pointer-events-none absolute right-8 h-3.5 w-3.5 animate-spin text-zinc-400" />
              )}
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onKeyDown}
                onFocus={onFocus}
                placeholder="Zoek stofnaam of merknaam…"
                className="h-8 w-full bg-transparent pl-8 pr-8 text-xs text-zinc-700 placeholder-zinc-400 outline-none dark:text-zinc-200 dark:placeholder-zinc-500"
              />
              <motion.button
                type="button"
                onClick={handleCollapse}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 320, damping: 30, delay: 0.1 }}
                className="absolute right-1.5 flex h-5 w-5 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-600 dark:hover:bg-zinc-700 dark:hover:text-zinc-300"
              >
                <X className="h-3 w-3" />
              </motion.button>
            </div>

            {/* Dropdown */}
            <AnimatePresence>
              {dropdownVisible && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: -6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: -6 }}
                  transition={{ duration: 0.13, ease: [0.25, 0.46, 0.45, 0.94] }}
                  className="absolute right-0 top-full z-[200] mt-2 w-[340px] origin-top-right overflow-hidden rounded-2xl border border-zinc-200/70 bg-white/95 py-1.5 shadow-2xl shadow-zinc-900/15 backdrop-blur-xl dark:border-zinc-700/60 dark:bg-zinc-900/98"
                >
                  {/* ── History mode ── */}
                  {showHistory && (
                    <>
                      <div className="flex items-center justify-between px-4 pb-1.5 pt-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                          Recente zoekopdrachten
                        </span>
                        <button
                          type="button"
                          onClick={clearHistory}
                          className="text-[10px] text-zinc-400 transition-colors hover:text-zinc-600 dark:hover:text-zinc-300"
                        >
                          Wis alles
                        </button>
                      </div>
                      {history.map((h, i) => (
                        <div
                          key={h.inn_naam}
                          className={cn(
                            "group flex w-full items-center gap-3 px-4 py-2.5 transition-colors",
                            i === activeIdx
                              ? "bg-zinc-50 dark:bg-zinc-800/60"
                              : "hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40",
                          )}
                          onMouseEnter={() => setActiveIdx(i)}
                        >
                          <Clock className="h-3.5 w-3.5 shrink-0 text-zinc-300 dark:text-zinc-600" />
                          <button
                            type="button"
                            onClick={() => selectHistory(h)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <span className="block text-sm font-semibold text-zinc-800 dark:text-zinc-100">
                              {h.inn_naam}
                            </span>
                            <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                              {h.merknamen[0] && <span>{h.merknamen[0]}</span>}
                              {h.merknamen[0] && h.domein && (
                                <span className="h-1 w-1 rounded-full bg-zinc-300 dark:bg-zinc-600" />
                              )}
                              {h.domein && <span>{h.domein}</span>}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => removeFromHistory(h.inn_naam, e)}
                            className="shrink-0 rounded p-0.5 text-zinc-300 opacity-0 transition-opacity hover:text-zinc-500 group-hover:opacity-100 dark:text-zinc-600 dark:hover:text-zinc-400"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </>
                  )}

                  {/* ── Suggestions mode ── */}
                  {showSuggestions && (
                    <>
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
                            {s.merknamen.length > 0 && <span>{highlight(s.merknamen[0])}</span>}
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
                    </>
                  )}

                  {/* Footer */}
                  <div className="border-t border-zinc-100 px-4 py-1.5 dark:border-white/5">
                    <p className="text-[10px] text-zinc-400">
                      ↑↓ navigeren · Enter kiezen · Esc sluiten
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
