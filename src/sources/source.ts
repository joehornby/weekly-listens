export type Scrobble = {
  artist: string;
  /** Unix seconds. */
  at: number;
};

/** One place that keeps a listening history: Last.fm or ListenBrainz. */
export interface MusicSource {
  readonly name: string;
  /** Unix seconds of the first scrobble, if the source can tell. */
  earliestScrobble(): Promise<number | undefined>;
  /** All scrobbles with `from <= at < to`. */
  scrobbles(from: number, to: number): Promise<Scrobble[]>;
}

export type FetchJsonOptions = {
  headers?: Record<string, string>;
  /** Says what the request is for, in error messages. */
  label: string;
  /** Turns a parsed response body into an error message, or undefined if it is not an error. */
  bodyError?: (body: unknown) => string | undefined;
  retries?: number;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * GET a JSON URL. Retries on rate limits and server errors. On other errors,
 * the thrown message includes what the server said, so that a log shows the
 * cause (for example "Last.fm error 10: Invalid API key").
 */
export async function fetchJson<T>(url: string, opts: FetchJsonOptions): Promise<T> {
  const retries = opts.retries ?? 5;
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, {
      headers: { "User-Agent": "weekly-listens", ...opts.headers },
    });
    const text = await response.text();
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      body = undefined;
    }

    const detail = (body !== undefined && opts.bodyError?.(body)) || text.slice(0, 200);
    const retryable = response.status === 429 || response.status >= 500;
    if (retryable && attempt < retries) {
      const wait =
        Number(response.headers.get("retry-after")) ||
        Number(response.headers.get("x-ratelimit-reset-in")) ||
        2 ** attempt;
      console.warn(`${opts.label}: HTTP ${response.status}, retry in ${wait}s`);
      await sleep(wait * 1000);
      continue;
    }
    if (!response.ok) {
      throw new Error(`${opts.label} failed: HTTP ${response.status} — ${detail}`);
    }
    const bodyError = body !== undefined ? opts.bodyError?.(body) : undefined;
    if (bodyError) throw new Error(`${opts.label} failed: ${bodyError}`);
    if (body === undefined) throw new Error(`${opts.label}: response is not JSON`);
    return body as T;
  }
}
