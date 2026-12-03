"use client";

import { useEffect, useRef, useState } from "react";
import { CAMS } from "../cams";

// Shared by the home page and the White Room.
export const PREFS_KEY = "sc:prefs:v1";
const KNOWN = new Set(CAMS.map((c) => c.id));

// Favorites + hidden cams from localStorage, cleaned up: strings only, no
// duplicates, and a hidden cam is never also a favorite. Ids of pulled cams are
// kept (they come back when the cam does) but never rendered.
export function loadPrefs() {
  const clean = (a) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === "string"))] : []);
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) || "{}");
    const hidden = clean(p.hidden);
    const favs = clean(p.favs).filter((id) => !hidden.includes(id));
    return { favs, hidden };
  } catch {
    return { favs: [], hidden: [] };
  }
}

export function isKnownCam(id) {
  return KNOWN.has(id);
}

// Run fn every `ms` while the tab is visible; catch up on return.
export function useVisibleInterval(fn, ms) {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    let last = Date.now();
    const tick = () => {
      if (document.hidden) return;
      last = Date.now();
      fnRef.current();
    };
    const t = setInterval(tick, ms);
    const onVis = () => {
      if (!document.hidden && Date.now() - last >= ms) tick();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [ms]);
}

const REFRESH_MS = 10 * 60 * 1000;

// Cam statuses + snowfall, hydrated from SSR initial data so the page renders
// immediately with zero spinner, then refreshed every 10 minutes in the background.
export function useLiveData(initial) {
  const hasInitialStatuses = Boolean(initial?.statuses && Object.keys(initial.statuses).length > 0);
  const hasInitialSnow = Boolean(initial?.snow && Object.keys(initial.snow).length > 0);

  const [statuses, setStatuses] = useState(initial?.statuses || {});
  const [snow, setSnow] = useState({
    snow: initial?.snow || {},
    forecast: initial?.forecast || {},
    snotel: initial?.snotel || {},
  });

  function loadStatus() {
    return fetch("/api/status")
      .then((r) => r.json())
      .then((d) => d.statuses && setStatuses(d.statuses))
      .catch(() => {});
  }
  function loadSnow() {
    return fetch("/api/snow")
      .then((r) => r.json())
      .then((d) => d.snow && setSnow({ snow: d.snow, forecast: d.forecast || {}, snotel: d.snotel || {} }))
      .catch(() => {});
  }

  // If SSR timed out on a cold cache, quietly backfill without blocking render.
  useEffect(() => {
    if (!hasInitialStatuses) loadStatus();
    if (!hasInitialSnow) loadSnow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useVisibleInterval(() => {
    loadStatus();
    loadSnow();
  }, REFRESH_MS);

  return { statuses, statusReady: true, snow: snow.snow, forecast: snow.forecast, snotel: snow.snotel };
}
