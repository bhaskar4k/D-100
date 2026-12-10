import { ResultSetHeader } from "mysql2";
import { PoolConnection } from "mysql2/promise";
import { Logger } from "../log/Logger";


/* After a parquet file is rewritten, saves its new size in T_DATASET.filesize and adds
   the size change to the user's used_storage. Runs on the caller's transaction.
   Skips everything if SizeAfter is null, and skips the quota update if SizeBefore is null. */
export async function ApplyIngestedSizeChange(
    connection: PoolConnection,
    options: {
        DatasetId: number;
        UserId: number;
        SizeBefore: number | null;
        SizeAfter: number | null;
        ContextLabel: string;
    }
): Promise<void> {
    const { DatasetId, UserId, SizeBefore, SizeAfter, ContextLabel } = options;

    if (SizeAfter === null) {
        return;
    }

    // Saves the new file size
    await connection.execute(
        `UPDATE T_DATASET SET filesize = ? WHERE id = ?`,
        [SizeAfter, DatasetId]
    );

    if (SizeBefore === null || SizeBefore === SizeAfter) {
        return;
    }

    // Adds the size change to the user's used storage; a missing quota row is only logged
    const delta = SizeAfter - SizeBefore;
    const [quotaResult] = await connection.execute<ResultSetHeader>(
        `UPDATE T_USER_STORAGE
         SET used_storage = used_storage + ?
         WHERE user_id = ?`,
        [delta, UserId]
    );

    if (quotaResult.affectedRows === 0) {
        await Logger.Info(
            `User ${UserId} has no T_USER_STORAGE row; used_storage not updated after ${ContextLabel}.`,
            UserId
        );
    }
}
