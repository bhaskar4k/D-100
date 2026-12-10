import { ConnectionPool } from "../data-access-layer/database";
import { UserStorageRow, UserStorageDetailsResponse } from "../entity/UserStorageEntity";


export class UserStorageBusiness {
    /* Returns the user's allowed, used and available storage in bytes, plus their plan.
       Plan is null when the quota doesn't match any plan. Sizes are strings to keep BIGINT precision. */
    static async DoGetUserStorageDetails(UserId: number): Promise<UserStorageDetailsResponse | null> {
        const pool = await ConnectionPool;

        // Reads the quota as text so large BIGINT values stay exact
        const [rows] = await pool.query<UserStorageRow[]>(
            `SELECT CAST(us.allowed_storage AS CHAR) AS allowed_storage,
                    CAST(us.used_storage AS CHAR) AS used_storage,
                    sm.name AS plan_name,
                    sm.\`enum\` AS plan_enum
             FROM T_USER_STORAGE us
             LEFT JOIN T_STORAGE_MASTER sm
                 ON sm.storage = us.allowed_storage
                 AND sm.is_active = 1
             WHERE us.user_id = ?
             LIMIT 1`,
            [UserId]
        );

        if (rows.length === 0) {
            return null;
        }

        const row = rows[0];
        const allowed = BigInt(row.allowed_storage);
        const used = BigInt(row.used_storage);
        // Never returns negative available space
        const available = used > allowed ? 0n : allowed - used;

        return {
            allowedStorage: allowed.toString(),
            usedStorage: used.toString(),
            availableStorage: available.toString(),
            planName: row.plan_name,
            planEnum: row.plan_enum,
        };
    }
}
