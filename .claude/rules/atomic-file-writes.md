# Atomic file writes and the `.bak` rollback contract

Every function that rewrites a parquet (or any file the rest of the pipeline reads live) in place must swap atomically:

1. Write to a sibling `<FilePath>.tmp`.
2. `os.replace(tmp, live)` — on POSIX and Windows this is atomic.
3. On any exception before the replace, delete the `.tmp` and leave `live` untouched.

Current implementations: `data-polish-py/.../ingestion/FileWriter.py` (`DeleteColumnFromParquet`, `RenameColumnInParquet`, `SaveLazyFrameAsParquet` callers) and `data-polish-py/.../processing/MissingValueHandler.py`.

## The `.bak` rollback contract

`HandleMissingValue` adds a second step because the DB commit that follows the file swap can itself fail:

- Before the swap, copy the live file to `<FilePath>.bak`.
- After the swap succeeds, return `backupPath` in the response.
- The Node caller must either delete `.bak` after its own DB transaction commits, or `fs.rename(bak, live)` to roll the file change back and then mark the row `FAILED`.
- If the Python side itself fails after swapping, it restores from `.bak` before returning `ErrorDto`.

The job that enforces this on the Node side is `api/src/worker-job/jobs/MissingValueHandlingJob.ts` — see `RestoreFromBackup` / `DeleteBackup`.

**Rule:** any new parquet-mutating `@expose`'d function uses the `.tmp` + `os.replace` pattern. If a DB commit follows the file swap, add the `.bak` contract and wire the Node caller to delete or restore it.

**Why:** a crash or power loss mid-write cannot leave a half-written parquet, and a DB-side rollback must be able to undo the file-side change — otherwise the row goes to `FAILED` with the cleaned file still on disk, and the next read sees mismatched schema vs. metadata.

**How to apply:** when adding a new parquet rewrite step, model it on `DeleteColumnFromParquet` (no DB side-effect) or `HandleMissingValue` (with `.bak`). Do not write directly over `FilePath`.
