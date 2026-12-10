import fs from "fs/promises";
import { RowDataPacket } from "mysql2";
import { ConnectionPool } from "../../data-access-layer/database";
import { GetRabbitMqChannel } from "../../config/RabbitMqConfig";
import { DatasetProcessingStatus } from "../../enum/DatasetProcessingStatus";
import { TrueFalse } from "../../enum/CommonEnum";
import { DatasetColumnActionType } from "../../enum/DatasetActionType";
import { RunPython } from "../../python-manager/PythonManager";
import { Logger } from "../../log/Logger";
import { BuildIngestFilePath } from "../../util/DatasetUtil";
import { SafeGetFileSize } from "../../util/FileUtil";
import { ApplyIngestedSizeChange } from "../../util/StorageAccountingUtil";
import { MissingValueHandlingQueuePayload } from "../../entity/DataCleaningEntity";
import { QueueRegistry } from "../QueueRegistry";
import { Semaphore } from "../../entity/Semaphore";
import { ColumnMetadata, HandleMissingValuePythonResponse } from "../../entity/DataCleaningEntity";
import {
    BuildColumnStateFromMetadata,
    BuildColumnStateFromRow,
    BuildMissingValueHandlingExtraData
} from "../../util/audit/MissingValueHandling";


interface DatasetOwnerLookupRow extends RowDataPacket {
    created_by: number;
}


const ProcessingTimeoutMs = Number(process.env.DATASET_PROCESSING_TIMEOUT_MS) || 30 * 60 * 1000;
const MaxParallelProcessing = Math.max(1, Number(process.env.MISSING_VALUE_HANDLING_MAX_PARALLEL) || 5);
const MissingValueHandlingQueue = process.env.RABBITMQ_MISSING_VALUE_HANDLING_QUEUE_NAME || "MISSING_VALUE_HANDLING";


// Limits how many jobs run at the same time
const ProcessingSemaphore = new Semaphore(MaxParallelProcessing);


// Number of jobs running right now
let ActiveJobCount = 0;

// Shows this queue on the Processing page
QueueRegistry.Register({
    DisplayName: "Missing Value Handling",
    QueueName: MissingValueHandlingQueue,
    MaxParallel: MaxParallelProcessing,
    GetProcessingCount: () => ActiveJobCount
});


/* Marks the dataset as PROCESSING. */
async function MarkStarted(DatasetId: number): Promise<void> {
    const pool = await ConnectionPool;

    await pool.execute(
        `UPDATE T_DATASET
         SET processing_status = ?,
         processing_initiated_on = NOW(3)
         WHERE id = ?`,
        [DatasetProcessingStatus.PROCESSING, DatasetId]
    );
}


/* Marks the dataset as FAILED. */
async function MarkFailed(DatasetId: number): Promise<void> {
    const pool = await ConnectionPool;

    await pool.execute(
        `UPDATE T_DATASET
         SET is_processed = ?,
             processing_status = ?,
             processing_completed_on = NOW(3),
             processing_time = TIMESTAMPDIFF(MICROSECOND, processing_initiated_on, NOW(3)) DIV 1000
         WHERE id = ?`,
        [TrueFalse.True, DatasetProcessingStatus.FAILED, DatasetId]
    );
}


/* Saves the column's new metadata, a column history row, the PROCESSED status
   and the file size change, all in one transaction. */
async function CommitSuccess(
    DatasetId: number,
    UserId: number,
    ColumnId: number,
    StrategyEnum: string,
    ConstantValue: string | null,
    SizeBefore: number | null,
    SizeAfter: number | null,
    Metadata: ColumnMetadata
): Promise<void> {
    const pool = await ConnectionPool;
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // Locks and reads the column's current state (FOR UPDATE blocks other writers)
        const [prevRows]: any = await connection.query(
            `SELECT type, nullable, unique_count, null_value_count
             FROM T_COLUMN
             WHERE id = ? AND dataset_id = ?
             LIMIT 1
             FOR UPDATE`,
            [ColumnId, DatasetId]
        );

        if (!prevRows || prevRows.length === 0) {
            // Column was deleted meanwhile: fails so the caller restores the file
            throw new Error(`Column ${ColumnId} not found for dataset ${DatasetId}; aborting commit.`);
        }

        const previousState = BuildColumnStateFromRow(prevRows[0]);

        // Saves the column's new metadata
        await connection.execute(
            `UPDATE T_COLUMN
             SET type = ?,
                 nullable = ?,
                 unique_count = ?,
                 null_value_count = ?,
                 modified_on = NOW(3)
             WHERE id = ? AND dataset_id = ?`,
            [
                Metadata.type,
                Metadata.nullable ? TrueFalse.True : TrueFalse.False,
                Metadata.uniqueCount,
                Metadata.nullValueCount,
                ColumnId,
                DatasetId
            ]
        );

        const currentState = BuildColumnStateFromMetadata(
            Metadata.type,
            Metadata.nullable,
            Metadata.uniqueCount,
            Metadata.nullValueCount
        );

        // Adds the column history row with the before and after state
        const extraData = BuildMissingValueHandlingExtraData(StrategyEnum, ConstantValue);

        await connection.execute(
            `INSERT INTO T_DATASET_COLUMN_HISTORY
                (dataset_id, action_type, column_id, previous_state, current_state, extra_data)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
                DatasetId,
                DatasetColumnActionType.MISSING_VALUE_HANDLING,
                ColumnId,
                JSON.stringify(previousState),
                JSON.stringify(currentState),
                JSON.stringify(extraData)
            ]
        );

        // Marks the dataset PROCESSED
        await connection.execute(
            `UPDATE T_DATASET
             SET is_processed = ?,
                 processing_status = ?,
                 processing_completed_on = NOW(3),
                 processing_time = TIMESTAMPDIFF(MICROSECOND, processing_initiated_on, NOW(3)) DIV 1000
             WHERE id = ?`,
            [TrueFalse.True, DatasetProcessingStatus.PROCESSED, DatasetId]
        );

        // Updates the dataset size and the user's used storage
        await ApplyIngestedSizeChange(connection, {
            DatasetId,
            UserId,
            SizeBefore,
            SizeAfter,
            ContextLabel: "missing value handling",
        });

        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}


/* Puts the backup file back in place of the changed file. Failures are only logged. */
async function RestoreFromBackup(FilePath: string, BackupPath: string): Promise<void> {
    try {
        await fs.rename(BackupPath, FilePath);
    } catch (error) {
        await Logger.Error(
            `Failed to restore parquet from backup. The dataset file may be stale. BackupPath='${BackupPath}', FilePath='${FilePath}'.`,
            error
        );
    }
}


/* Deletes the backup file. A leftover backup is harmless, so failures are only logged. */
async function DeleteBackup(BackupPath: string): Promise<void> {
    try {
        await fs.unlink(BackupPath);
    } catch (error) {
        await Logger.Error(`Failed to delete missing-value backup at '${BackupPath}'.`, error);
    }
}


/* Runs one missing-value handling job: Python fills the column's missing values in the parquet,
   then the database is updated. If saving fails, the file is restored from its backup. */
async function HandleMissingValueJob(Payload: MissingValueHandlingQueuePayload): Promise<void> {
    const FilePath = BuildIngestFilePath(Payload.datasetUid);

    let backupPath: string | null = null;

    try {
        // Reads the dataset owner, needed for the storage quota update
        const pool = await ConnectionPool;
        const [ownerRows] = await pool.query<DatasetOwnerLookupRow[]>(
            `SELECT created_by FROM T_DATASET WHERE id = ? LIMIT 1`,
            [Payload.datasetId]
        );
        if (ownerRows.length === 0) {
            throw new Error(`Dataset ${Payload.datasetId} not found; aborting missing-value job.`);
        }
        const userId = Number(ownerRows[0].created_by);

        await MarkStarted(Payload.datasetId);

        // File size before the change, for the storage quota update
        const sizeBefore = await SafeGetFileSize(FilePath, `Dataset ${Payload.datasetUid} ingested parquet (before missing value handling)`);

        // Fills the missing values in the parquet file through Python
        const response = await RunPython<HandleMissingValuePythonResponse>(
            "HandleMissingValue",
            {
                FilePath,
                ColumnName: Payload.columnName,
                ReplacementStrategy: Payload.strategyEnum,
                ConstantValue: Payload.constantValue
            },
            ProcessingTimeoutMs
        );

        if (!response.success || !response.data) {
            // Python leaves the file unchanged when it fails
            throw new Error(`Python returned error (HandleMissingValue): ${response.message}`);
        }

        backupPath = response.data.backupPath;

        const sizeAfter = await SafeGetFileSize(FilePath, `Dataset ${Payload.datasetUid} ingested parquet (after missing value handling)`);

        // Saves the results to the database
        try {
            await CommitSuccess(
                Payload.datasetId,
                userId,
                Payload.columnId,
                Payload.strategyEnum,
                Payload.constantValue ?? null,
                sizeBefore,
                sizeAfter,
                response.data.columnMetadata
            );
        } catch (dbError) {
            // Saving failed: restores the old file so it matches the database
            await RestoreFromBackup(FilePath, backupPath);
            backupPath = null;
            throw dbError;
        }

        // Everything is saved, so the backup is no longer needed
        await DeleteBackup(backupPath);
        backupPath = null;

        await Logger.Info(
            `Missing-value handling finished for dataset ${Payload.datasetId}, column '${Payload.columnName}', strategy '${Payload.strategyEnum}' (nulls left: ${response.data.columnMetadata.nullValueCount}).`
        );
    } catch (error) {
        if (backupPath) {
            // Restores the backup if it's still there
            await RestoreFromBackup(FilePath, backupPath);
        }

        await MarkFailed(Payload.datasetId);

        await Logger.Error(
            `Missing-value handling failed for dataset ${Payload.datasetId}, column '${Payload.columnName}', strategy '${Payload.strategyEnum}'.`,
            error
        );
    }
}


/* Called on every worker tick. Takes messages from the queue while slots are free
   and runs each job in the background. Returns once the queue is empty. */
export async function MissingValueHandlingTick(): Promise<void> {
    const channel = GetRabbitMqChannel();
    await channel.assertQueue(MissingValueHandlingQueue, { durable: true });

    while (true) {
        await ProcessingSemaphore.Acquire();

        const message = await channel.get(MissingValueHandlingQueue, { noAck: false });

        // Stops when the queue is empty
        if (message === false) {
            ProcessingSemaphore.Release();
            break;
        }

        ActiveJobCount += 1;

        // Runs the job without blocking the loop
        void (async () => {
            try {
                const payload = JSON.parse(message.content.toString()) as Partial<MissingValueHandlingQueuePayload>;
                const datasetId = Number(payload?.datasetId);
                const columnId = Number(payload?.columnId);

                if (!Number.isFinite(datasetId) || datasetId <= 0
                    || !Number.isFinite(columnId) || columnId <= 0
                    || !payload.datasetUid || !payload.columnName || !payload.strategyEnum) {
                    await Logger.Error(`MissingValueHandling: invalid payload '${message.content.toString()}'`);
                    channel.ack(message);
                    return;
                }

                await HandleMissingValueJob(payload as MissingValueHandlingQueuePayload);
                channel.ack(message);
            } catch (error) {
                await Logger.Error("MissingValueHandling: tick error.", error);
                // Drops the message instead of requeueing, so a bad message can't loop forever
                channel.nack(message, false, false);
            } finally {
                ActiveJobCount -= 1;
                ProcessingSemaphore.Release();
            }
        })();
    }
}
