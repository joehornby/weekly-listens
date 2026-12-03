import { lastFm } from "./sources/lastfm.js";
import { listenBrainz } from "./sources/listenbrainz.js";
import type { MusicSource } from "./sources/source.js";

export type Config = {
  source: MusicSource;
  dataDir: string;
  timeZone: string;
  /** Unix seconds. */
  historyStart?: number;
  dryRun: boolean;
  githubToken?: string;
  soundtrackGistId?: string;
  timeCapsuleGistId?: string;
};

type Env = Record<string, string | undefined>;

export function loadConfig(env: Env = process.env): Config {
  const value = (name: string) => env[name]?.trim() || undefined;
  const required = (name: string) => {
    const v = value(name);
    if (!v) throw new Error(`Missing environment variable: ${name}`);
    return v;
  };

  // Default to ListenBrainz if it is set up, else Last.fm.
  const sourceName = value("MUSIC_SOURCE") ?? (value("LISTENBRAINZ_USERNAME") ? "listenbrainz" : "lastfm");
  let source: MusicSource;
  if (sourceName === "listenbrainz") {
    source = listenBrainz(required("LISTENBRAINZ_USERNAME"), value("LISTENBRAINZ_TOKEN"));
  } else if (sourceName === "lastfm") {
    source = lastFm(required("LASTFM_USERNAME"), required("LASTFM_KEY"));
  } else {
    throw new Error(`MUSIC_SOURCE must be "lastfm" or "listenbrainz", not "${sourceName}"`);
  }

  const historyStart = value("HISTORY_START");
  const dryRun = env.NODE_ENV === "development" || env.DRY_RUN === "1";

  const config: Config = {
    source,
    dataDir: value("DATA_DIR") ?? ".data",
    timeZone: value("TIMEZONE") ?? "UTC",
    historyStart: historyStart ? Date.parse(historyStart) / 1000 : undefined,
    dryRun,
    githubToken: value("GH_TOKEN"),
    // The old names still work, so the gists that are pinned now stay pinned.
    soundtrackGistId: value("SOUNDTRACK_GIST_ID") ?? value("ARTISTS_GIST_ID") ?? value("GIST_ID"),
    timeCapsuleGistId: value("TIME_CAPSULE_GIST_ID") ?? value("ANALYTICS_GIST_ID"),
  };

  if (config.historyStart !== undefined && Number.isNaN(config.historyStart)) {
    throw new Error(`HISTORY_START is not a date: ${historyStart}`);
  }
  // Fail early on a bad time zone, not after a long sync.
  new Intl.DateTimeFormat("en", { timeZone: config.timeZone });
  if (!dryRun) required("GH_TOKEN");
  return config;
}
