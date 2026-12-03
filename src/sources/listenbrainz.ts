import { fetchJson, type MusicSource, type Scrobble } from "./source.js";

const API = "https://api.listenbrainz.org/1";
const PAGE_SIZE = 1000; // The largest count that the API accepts.

type ListensResponse = {
  payload: {
    count: number;
    oldest_listen_ts?: number;
    latest_listen_ts?: number;
    listens: Array<{
      listened_at: number;
      track_metadata: { artist_name: string; track_name: string };
    }>;
  };
};

/** Listens on ListenBrainz are public, so a token is optional. It gives higher rate limits. */
export function listenBrainz(username: string, token?: string): MusicSource {
  const user = encodeURIComponent(username);
  const headers: Record<string, string> = token ? { Authorization: `Token ${token}` } : {};
  const bodyError = (body: unknown) => {
    const b = body as { code?: number; error?: string };
    return b && typeof b.error === "string" ? `ListenBrainz: ${b.error}` : undefined;
  };

  const listens = (params: string) =>
    fetchJson<ListensResponse>(`${API}/user/${user}/listens?${params}`, {
      headers,
      label: "ListenBrainz listens",
      bodyError,
    });

  return {
    name: "listenbrainz",

    async earliestScrobble() {
      const { payload } = await listens("count=1");
      return payload.oldest_listen_ts || undefined;
    },

    async scrobbles(from, to) {
      const out: Scrobble[] = [];
      // The API gives the newest listens first. Page back from `to` until we pass `from`.
      let maxTs = to;
      for (;;) {
        const { payload } = await listens(`max_ts=${maxTs}&count=${PAGE_SIZE}`);
        if (payload.listens.length === 0) break;
        for (const l of payload.listens) {
          if (l.listened_at >= from && l.listened_at < to) {
            out.push({ artist: l.track_metadata.artist_name, at: l.listened_at });
          }
        }
        const oldest = payload.listens[payload.listens.length - 1].listened_at;
        if (oldest < from || oldest >= maxTs) break;
        maxTs = oldest;
      }
      return out;
    },
  };
}
