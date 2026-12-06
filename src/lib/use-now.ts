"use client";

import { useSyncExternalStore } from "react";

let sharedNow = Date.now();
const listeners = new Set<() => void>();
let intervalStarted = false;

function subscribeClock(listener: () => void) {
  listeners.add(listener);
  if (!intervalStarted && typeof window !== "undefined") {
    intervalStarted = true;
    window.setInterval(() => {
      sharedNow = Date.now();
      listeners.forEach((l) => l());
    }, 1000);
  }
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return sharedNow;
}

function getServerSnapshot() {
  return null;
}

/**
 * Shared 1-second client clock using useSyncExternalStore so SSR hydration stays clean.
 * Returns null during SSR/initial hydration and epoch ms on the client.
 */
export function useNowMs(): number | null {
  return useSyncExternalStore(subscribeClock, getSnapshot, getServerSnapshot);
}
