import type { MusicSource } from "./sources/source.js";
import type { Store } from "./store.js";

const DAY = 86_400;
const CHUNK = 90 * DAY;
/** Last.fm started in 2002. Used only if the source cannot give its first scrobble. */
const FALLBACK_START = Date.UTC(2002, 0, 1) / 1000;

export type SyncOptions = {
  /** Unix seconds. */
  now: number;
  dayKey: (unixSeconds: number) => string;
  /** Unix seconds. Do not read history before this time. */
  historyStart?: number;
  /** Called after each chunk, so that a long first sync can continue after a failure. */
  checkpoint?: (store: Store) => Promise<void>;
  log?: (message: string) => void;
};

/**
 * Brings the store up to `now`.
 *
 * The first sync reads the full history in 90-day chunks. Later syncs read
 * again from 4 days before the last sync, and replace each day from 2 days
 * before it. Thus scrobbles that arrive late (for example from a phone that
 * was offline) are counted, and no scrobble is counted twice.
 */
export async function syncStore(store: Store, source: MusicSource, opts: SyncOptions) {
  const log = opts.log ?? (() => {});
  const { syncedUntil } = store.meta;

  let from: number;
  let replaceFrom: string;
  if (syncedUntil) {
    from = syncedUntil - 4 * DAY;
    replaceFrom = opts.dayKey(syncedUntil - 2 * DAY);
  } else {
    const earliest = (await source.earliestScrobble()) ?? FALLBACK_START;
    from = Math.max(earliest, opts.historyStart ?? 0);
    replaceFrom = "";
    log(`First sync: reading history from ${new Date(from * 1000).toISOString().slice(0, 10)}`);
  }

  for (const key of Object.keys(store.days)) {
    if (key >= replaceFrom) delete store.days[key];
  }

  for (let start = from; start < opts.now; start += CHUNK) {
    const end = Math.min(start + CHUNK, opts.now);
    const scrobbles = await source.scrobbles(start, end);
    for (const { artist, at } of scrobbles) {
      const key = opts.dayKey(at);
      if (key < replaceFrom || !artist) continue;
      const day = (store.days[key] ??= {});
      day[artist] = (day[artist] ?? 0) + 1;
    }
    store.meta.syncedUntil = end;
    if (scrobbles.length > 0 || end === opts.now) {
      log(`  ${opts.dayKey(start)} → ${opts.dayKey(end - 1)}: ${scrobbles.length} scrobbles`);
    }
    await opts.checkpoint?.(store);
  }
}
