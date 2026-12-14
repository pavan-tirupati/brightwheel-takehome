"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { State } from "./types";

export interface Meta { store: string; llm: string }

// Polls the shared store so changes made on another device show up within a few seconds.
export function useFrontDesk(intervalMs = 2500) {
  const [state, setState] = useState<State | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    if (busy.current) return;
    try {
      const r = await fetch("/api/state", { cache: "no-store" });
      const j = await r.json();
      setState((prev) => (prev && prev.version === j.state.version && prev.messages.length === j.state.messages.length ? prev : j.state));
      setMeta(j.meta);
    } catch {}
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, intervalMs);
    return () => clearInterval(t);
  }, [refresh, intervalMs]);

  const post = useCallback(async (url: string, body: unknown) => {
    busy.current = true;
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json();
      if (j.state) setState(j.state);
      return j;
    } finally {
      busy.current = false;
    }
  }, []);

  return { state, meta, post, refresh };
}

export function ago(iso: string, nowMs = Date.now()): string {
  const s = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, "0")}s`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  return `${Math.floor(h / 24)}d`;
}

export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}
