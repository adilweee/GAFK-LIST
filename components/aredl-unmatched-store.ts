'use client';

export type UnmatchedAredlEntry = { id: number; name: string; creator: string | null; reason: 'not-found' | 'creator-mismatch' };
const queueKey = 'gafk-aredl-unmatched-v1';
const dismissedKey = 'gafk-aredl-manually-matched-v1';
const eventName = 'gafk-aredl-unmatched-updated';

function readDismissed() {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(dismissedKey) ?? '[]');
    return new Set<number>(Array.isArray(parsed) ? parsed : []);
  } catch { return new Set<number>(); }
}

export function readUnmatchedAredlEntries(): UnmatchedAredlEntry[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(queueKey) ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

export function subscribeUnmatchedAredlEntries(listener: () => void) {
  window.addEventListener(eventName, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(eventName, listener);
    window.removeEventListener('storage', listener);
  };
}

export function updateUnmatchedAredlEntries(processedIds: number[], unmatched: UnmatchedAredlEntry[]) {
  const processed = new Set(processedIds);
  const dismissed = readDismissed();
  const existing = readUnmatchedAredlEntries().filter((entry) => !processed.has(entry.id));
  const merged = new Map(existing.map((entry) => [entry.id, entry]));
  for (const entry of unmatched) if (!dismissed.has(entry.id)) merged.set(entry.id, entry);
  localStorage.setItem(queueKey, JSON.stringify([...merged.values()]));
  window.dispatchEvent(new Event(eventName));
}

export function dismissUnmatchedAredlEntry(id: number) {
  const dismissed = readDismissed();
  dismissed.add(id);
  localStorage.setItem(dismissedKey, JSON.stringify([...dismissed]));
  localStorage.setItem(queueKey, JSON.stringify(readUnmatchedAredlEntries().filter((entry) => entry.id !== id)));
  window.dispatchEvent(new Event(eventName));
}
