# coldthread

Search Reddit posts and comments. It works in two modes:

- **Live only:** with no local database, every search goes to PullPush, a public archive. The hosted site uses this mode.
- **Archive:** with a local database, you also get full-text search over your own data, timelines, export, and a JSON API modelled on Arctic Shift.

Not affiliated with Reddit.

## Run live only

    npm install
    npm run build && npm start

## Run with an archive

    npm install
    npm run import          # 2005-06 to 2007-12, about 1.6 GB on disk
    npm run build && npm start

Tested on Node 26. It uses the SQLite and zstd support that is built into Node.

## Add data

    npm run import -- --from 2008-01 --to 2008-06
    npm run import -- --from 2015-01 --to 2015-12 --subreddits nepal,technology

- Finished months are skipped, so you can stop and run it again.
- A subreddit filter saves disk space only. The importer still downloads each full month.
- A filtered import does not count as a full month. It is searchable, but the coverage chart does not include it.
- `--source` takes another base URL or a local folder with `submissions/` and `comments/`.
- The importer starts no new file when free disk space is below 30 GB (`--min-free-gb`).

The default source is the `Binxk/pushshift-reddit` mirror on Hugging Face. It ends at 2025-12.
Later months are torrents, listed in the Arctic Shift repository.

## Live lookup

The search page can also ask PullPush, a public archive with newer data (seen up to October 2026).
The browser sends the search to pullpush.io and keeps answers in memory for ten minutes. PullPush refuses requests from hosting providers such as Vercel. PullPush is slow and can miss items.
Live results are not saved, and export does not include them.

## Layout

- `scripts/import.mjs`: streams dumps into the database
- `lib/query.ts`: checks and parses request parameters
- `lib/archive.ts`: all database reads
- `lib/pullpush.ts`: live lookup
- `app/api`: JSON routes, described at `/docs`

## Limits

In live mode, each visitor has their own PullPush rate limit, because the browser makes the requests.

SQLite queries run on the server thread, so one slow query delays the others. This is correct for local use of the archive mode.
Move to Postgres or ClickHouse before public use or before you load the large years.
