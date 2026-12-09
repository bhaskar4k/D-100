import { PoolConnection } from "mysql2/promise";
import { DatasetActionType } from "../../enum/DatasetActionType";


// Writes one T_DATASET_HISTORY row on the caller's connection, so it commits or rolls back
// together with the change it describes. The caller owns the transaction.
export async function InsertDatasetHistory(
    connection: PoolConnection,
    DatasetId: number,
    ActionType: DatasetActionType,
    ActionMessage: string
): Promise<void> {
    await connection.execute(
        `INSERT INTO T_DATASET_HISTORY (dataset_id, action_type, action_message)
         VALUES (?, ?, ?)`,
        [DatasetId, ActionType, ActionMessage]
    );
}
