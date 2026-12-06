"use client";

import { useEffect, useState } from "react";
import { readTracker, trackerStorageKey, writeTracker } from "./tracker";
import type { TrackerEntry } from "./tracker";

const trackerChanged = "internradar:tracker-changed";

export function useTracker() {
  const [entries, setEntries] = useState<TrackerEntry[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "unavailable">("loading");
  const [writeError, setWriteError] = useState(false);

  useEffect(() => {
    function refresh() {
      try {
        setEntries(readTracker(window.localStorage.getItem(trackerStorageKey)));
        setState("ready");
      } catch {
        setState("unavailable");
      }
    }

    function sync(event: StorageEvent) {
      if (event.key === null || event.key === trackerStorageKey) refresh();
    }

    refresh();
    window.addEventListener("storage", sync);
    window.addEventListener(trackerChanged, refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(trackerChanged, refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);

  function change(update: (current: TrackerEntry[]) => TrackerEntry[]) {
    try {
      setEntries(writeTracker(window.localStorage, update));
      setWriteError(false);
      window.dispatchEvent(new Event(trackerChanged));
      return true;
    } catch {
      setWriteError(true);
      return false;
    }
  }

  const error = state === "unavailable" ? "Your tracker could not be read from this browser." :
    writeError ? "Your change could not be saved in this browser. Check that browser storage is available and try again." : null;

  return { entries, state, error, change };
}
