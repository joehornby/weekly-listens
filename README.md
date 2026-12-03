# Weekly Listens

Two pinned gists for a GitHub profile, made from your full listening history on
[Last.fm](https://www.last.fm) or [ListenBrainz](https://listenbrainz.org).

**🎧 An Everything Everything week · 26 Nov – 2 Dec**

```text
Everything Everything ▂▁█▁▁▁▄   67  #1 · 3 wks
Dutch Uncles          ▁▁▂▁▁▁█    5  new
alt-J                 ▁▁▁▁▁▁▂    3  all-time #2
Arcade Fire           ▁▁█▁▁▁▁    3  back · 4 yrs
Editors               ▂▁▁▁▁▁▁    1  since 2009
```

The top artists of the last 7 full days. The sparkline shows when in the week you
played each artist. The note comes from your full history: new, back after a long
gap, a run of weeks at #1, all-time rank, or the year you first played them.

**🕰 This week, years ago**

```text
 5 yrs ago  Mk.gee · Low Roar · Nilüfer Yanya
10 yrs ago  Bon Iver · alt-J · Foals
15 yrs ago  Foals · Wild Beasts · Bombay Bicycle…
```

Your top artists in this ISO week, 5, 10 and 15 years ago. If your history is
shorter than 15 years, the last row is the oldest year that you have (for example
"13 yrs ago").

## How it works

1. The script keeps a **listening store**: the plays for each artist on each day.
   The first run reads your full history. Each later run reads only the last few
   days.
2. It makes the two gists from the store and updates them. The title of each gist
   is its file name, so the script renames the file each time.

In GitHub Actions, the store is kept in the Actions cache. It is only a copy of
the history that your source already keeps, so nothing is committed to the repo.
If GitHub removes the cache (after 7 days with no runs), the next run reads the
full history again.

To read the full history again on purpose (for example after you import old
scrobbles into ListenBrainz), start the workflow by hand and select **rebuild**:
`gh workflow run update-chart.yml -f rebuild=true`.

## Setup

1. Make two gists on GitHub and pin them to your profile.
2. Make a GitHub token with the `gist` scope.
3. Set up one source:
   - **ListenBrainz:** only your username. A
     [user token](https://listenbrainz.org/settings/) is optional and gives higher
     rate limits.
   - **Last.fm:** your username and an [API key](https://www.last.fm/api/account/create).
4. Add these to the repo's Actions settings:

| Name | Type | Notes |
| --- | --- | --- |
| `GH_TOKEN` | secret | Token with the `gist` scope |
| `SOUNDTRACK_GIST_ID` | secret | The 🎧 gist. `ARTISTS_GIST_ID` also works. |
| `TIME_CAPSULE_GIST_ID` | secret | The 🕰 gist. `ANALYTICS_GIST_ID` also works. |
| `LISTENBRAINZ_USERNAME` | secret | For ListenBrainz |
| `LISTENBRAINZ_TOKEN` | secret | Optional |
| `LASTFM_USERNAME`, `LASTFM_KEY` | secret | For Last.fm |
| `MUSIC_SOURCE` | variable | `lastfm` or `listenbrainz`. If empty: ListenBrainz when its username is set, else Last.fm. |
| `TIMEZONE` | variable | Sets where a day starts and ends. Default `Europe/London`. |

The workflow runs each day at 08:00 UTC, on each push to `main`, and when you
start it by hand.

Each source has its own store (`.data/lastfm/`, `.data/listenbrainz/`), so you
can change the source at any time. The first run with a new source reads its full
history.

## Local use

```bash
bun install
cp .env.example .env   # then fill it in
bun run dry-run        # syncs the store in .data/ and prints the gists, but does not change them
bun run start          # also updates the gists
bun test
```

`HISTORY_START=2020-01-01` limits how far back the first sync reads. This is
useful for a quick test.
