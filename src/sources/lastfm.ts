import { fetchJson, type MusicSource, type Scrobble } from "./source.js";

const API = "https://ws.audioscrobbler.com/2.0/";
const PAGE_SIZE = 200; // The largest limit that user.getRecentTracks accepts.

type RecentTrack = {
  artist: { "#text": string };
  date?: { uts: string };
  "@attr"?: { nowplaying?: string };
};

type RecentTracksResponse = {
  recenttracks: {
    track: RecentTrack[] | RecentTrack;
    "@attr": { totalPages: string; page: string };
  };
};

type UserInfoResponse = {
  user: { registered: { unixtime: string | number } };
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function lastFm(username: string, apiKey: string): MusicSource {
  const call = <T>(method: string, params: Record<string, string | number>) => {
    const query = new URLSearchParams({
      method,
      user: username,
      api_key: apiKey,
      format: "json",
      ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
    });
    return fetchJson<T>(`${API}?${query}`, {
      label: `Last.fm ${method}`,
      bodyError: (body) => {
        const b = body as { error?: number; message?: string };
        return b && b.error ? `Last.fm error ${b.error}: ${b.message}` : undefined;
      },
    });
  };

  return {
    name: "lastfm",

    async earliestScrobble() {
      const { user } = await call<UserInfoResponse>("user.getinfo", {});
      return Number(user.registered.unixtime) || undefined;
    },

    async scrobbles(from, to) {
      const out: Scrobble[] = [];
      for (let page = 1, totalPages = 1; page <= totalPages; page++) {
        const { recenttracks } = await call<RecentTracksResponse>("user.getrecenttracks", {
          from,
          to,
          limit: PAGE_SIZE,
          page,
        });
        totalPages = Number(recenttracks["@attr"].totalPages) || 0;
        const tracks = Array.isArray(recenttracks.track)
          ? recenttracks.track
          : [recenttracks.track];
        for (const t of tracks) {
          if (!t?.date || t["@attr"]?.nowplaying) continue;
          const at = Number(t.date.uts);
          if (at >= from && at < to) out.push({ artist: t.artist["#text"], at });
        }
        if (page < totalPages) await sleep(250); // Be polite to the API.
      }
      return out;
    },
  };
}
