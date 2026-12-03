import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

/** Plays for each artist on one day. Artist names are kept as the source gives them. */
export type DayCounts = Record<string, number>;

/** Day key ("YYYY-MM-DD") → plays per artist. */
export type Days = Record<string, DayCounts>;

export type StoreMeta = {
  source: string;
  timeZone: string;
  /** Unix seconds. All scrobbles before this time are in the store. */
  syncedUntil?: number;
};

export type Store = { meta: StoreMeta; days: Days };

/**
 * The store lives in `<dataDir>/<source>/`: a meta.json file and one JSON file
 * for each year of days, so that a daily update changes only one small file.
 */
export async function loadStore(
  dataDir: string,
  source: string,
  timeZone: string
): Promise<Store> {
  const dir = join(dataDir, source);
  const meta = await readJson<StoreMeta>(join(dir, "meta.json"));
  if (meta && meta.timeZone !== timeZone) {
    throw new Error(
      `The store in ${dir} uses time zone ${meta.timeZone}, not ${timeZone}. ` +
        "Delete the store to rebuild it, or set TIMEZONE to the old value."
    );
  }

  const days: Days = {};
  const files = await readdir(join(dir, "days")).catch(() => [] as string[]);
  for (const file of files.filter((f) => f.endsWith(".json"))) {
    Object.assign(days, await readJson<Days>(join(dir, "days", file)));
  }

  return { meta: meta ?? { source, timeZone }, days };
}

export async function saveStore(dataDir: string, store: Store): Promise<void> {
  const dir = join(dataDir, store.meta.source);
  await mkdir(join(dir, "days"), { recursive: true });

  const years = new Map<string, Days>();
  for (const key of Object.keys(store.days).sort()) {
    const year = key.slice(0, 4);
    if (!years.has(year)) years.set(year, {});
    years.get(year)![key] = sortObject(store.days[key]);
  }

  for (const [year, days] of years) {
    await writeJson(join(dir, "days", `${year}.json`), days);
  }
  await writeJson(join(dir, "meta.json"), store.meta);
}

async function readJson<T>(path: string): Promise<T | undefined> {
  try {
    return JSON.parse(await readFile(path, "utf8")) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

async function writeJson(path: string, value: unknown) {
  // One day on each line: easy to read, and small diffs in git.
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const entries = Object.entries(value).map(
      ([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`
    );
    await writeFile(path, `{\n${entries.join(",\n")}\n}\n`);
    return;
  }
  await writeFile(path, JSON.stringify(value, null, 2) + "\n");
}

function sortObject(counts: DayCounts): DayCounts {
  return Object.fromEntries(
    Object.entries(counts).sort(([a], [b]) => a.localeCompare(b))
  );
}
