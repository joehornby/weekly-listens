import { loadConfig } from "./config.js";
import { addDays, makeDayKeyer } from "./dates.js";
import { updateGist } from "./gist.js";
import { renderSoundtrack, type Gist } from "./soundtrack.js";
import { loadStore, saveStore } from "./store.js";
import { syncStore } from "./sync.js";
import { renderTimeCapsule } from "./timecapsule.js";

async function main() {
  const config = loadConfig();
  const { source, dataDir, timeZone } = config;
  const dayKey = makeDayKeyer(timeZone);
  const now = Math.floor(Date.now() / 1000);

  console.log(`Source: ${source.name}. Store: ${dataDir}/${source.name}. Time zone: ${timeZone}.`);
  const store = await loadStore(dataDir, source.name, timeZone);
  await syncStore(store, source, {
    now,
    dayKey,
    historyStart: config.historyStart,
    checkpoint: (s) => saveStore(dataDir, s),
    log: console.log,
  });
  await saveStore(dataDir, store);

  const today = dayKey(now);
  // The soundtrack uses the last 7 full days, so that it is never almost empty.
  const gists: Array<[string, string | undefined, Gist]> = [
    ["Soundtrack", config.soundtrackGistId, renderSoundtrack(store.days, addDays(today, -1))],
    ["Time capsule", config.timeCapsuleGistId, renderTimeCapsule(store.days, today)],
  ];

  let failed = false;
  for (const [label, gistId, gist] of gists) {
    console.log(`\n${gist.title}\n${gist.content}\n`);
    if (config.dryRun) continue;
    if (!gistId) {
      console.warn(`${label}: no gist ID is set, so this gist is not updated.`);
      continue;
    }
    try {
      await updateGist(config.githubToken!, gistId, gist);
      console.log(`${label}: gist updated.`);
    } catch (error) {
      failed = true;
      console.error(`${label}: gist update failed:`, error);
    }
  }
  if (config.dryRun) console.log("Dry run: no gists were changed.");
  if (failed) process.exit(1);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
