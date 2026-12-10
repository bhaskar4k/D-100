import { ResultSetHeader, RowDataPacket } from "mysql2";
import { ConnectionPool } from "../../data-access-layer/database";
import { GetRabbitMqChannel } from "../../config/RabbitMqConfig";
import { DatasetProcessingStatus } from "../../enum/DatasetProcessingStatus";
import { TrueFalse } from "../../enum/CommonEnum";
import { RunPython } from "../../python-manager/PythonManager";
import { Logger } from "../../log/Logger";
import { BuildRawFilePath, BuildIngestFilePath } from "../../util/DatasetUtil";
import { SafeGetFileSize } from "../../util/FileUtil";
import { QueueRegistry } from "../QueueRegistry";
import { Semaphore } from "../../entity/Semaphore";
import { DatasetRowForProcessing, DatafileMetadata } from "../../entity/DatasetEntity";
import { DatasetActionType } from "../../enum/DatasetActionType";
import { DatasetBusiness } from "../../business/DatasetBusiness";


const ProcessingTimeoutMs = Number(process.env.DATASET_PROCESSING_TIMEOUT_MS) || 30 * 60 * 1000;
const MaxParallelProcessing = Math.max(1, Number(process.env.DATASET_PROCESSING_MAX_PARALLEL) || 5);
const DatasetProcessingQueue = process.env.RABBITMQ_DATASET_PROCESSING_QUEUE_NAME || "DATASET_PROCESSING";


const ProcessingSemaphore = new Semaphore(MaxParallelProcessing);

let ActiveJobCount = 0;

QueueRegistry.Register({
    DisplayName: "Dataset Processing",
    QueueName: DatasetProcessingQueue,
    MaxParallel: MaxParallelProcessing,
    GetProcessingCount: () => ActiveJobCount
});



/* Updates dataset processing as started */
async function MarkStarted(DatasetId: number): Promise<void> {
    const pool = await ConnectionPool;
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        await connection.execute(
            `UPDATE T_DATASET
             SET processing_status = ?, processing_initiated_on = NOW(3)
             WHERE id = ?`,
            [DatasetProcessingStatus.PROCESSING, DatasetId]
        );

        await DatasetBusiness.InsertIntoDatasetHistory(
            connection,
            DatasetId,
            DatasetActionType.DATASET_PROCESSING_STARTED,
            "Processing has been started."
        );

        await connection.commit();
    } catch (error) {
        try { await connection.rollback(); } catch { /* ignore */ }
        throw error;
    } finally {
        connection.release();
    }
}


/* Updates dataset processing as failed */
async function MarkFailed(DatasetId: number): Promise<void> {
    const pool = await ConnectionPool;
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        await connection.execute(
            `UPDATE T_DATASET
             SET processing_status = ?,
                 processing_completed_on = NOW(3),
                 processing_time = TIMESTAMPDIFF(MICROSECOND, processing_initiated_on, NOW(3)) DIV 1000
             WHERE id = ?`,
            [DatasetProcessingStatus.FAILED, DatasetId]
        );

        await DatasetBusiness.InsertIntoDatasetHistory(
            connection,
            DatasetId,
            DatasetActionType.DATASET_PROCESSING_FAILED,
            "Processing has been failed."
        );

        await connection.commit();
    } catch (error) {
        try { await connection.rollback(); } catch { /* ignore */ }
        throw error;
    } finally {
        connection.release();
    }
}


/* Updates the dataset with the metadata and marks it as processed. 
Also updates the user's quota if a valid ingested file size is provided. */
async function PersistMetadata(
    DatasetId: number,
    UserId: number,
    IngestedFileSize: number | null,
    Metadata: DatafileMetadata
): Promise<void> {
    const pool = await ConnectionPool;
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // Clear any columns from an earlier run so a reprocess doesn't leave duplicates behind.
        await connection.execute(`DELETE FROM T_COLUMN WHERE dataset_id = ?`, [DatasetId]);

        if (Metadata.columnInfo.length > 0) {
            const placeholders = Metadata.columnInfo.map(() => "(?, ?, ?, ?, ?, ?)").join(", ");
            const values: unknown[] = [];

            for (const Column of Metadata.columnInfo) {
                values.push(
                    DatasetId,
                    Column.name,
                    Column.type,
                    Column.nullable ? TrueFalse.True : TrueFalse.False,
                    Column.uniqueCount,
                    Column.nullValueCount
                );
            }

            await connection.query(
                `INSERT INTO T_COLUMN (dataset_id, column_name, type, nullable, unique_count, null_value_count) VALUES ${placeholders}`,
                values
            );
        }

        await connection.execute(
            `UPDATE T_DATASET
             SET row_count = ?,
                 is_processed = ?,
                 processing_status = ?,
                 processing_completed_on = NOW(3),
                 processing_time = TIMESTAMPDIFF(MICROSECOND, processing_initiated_on, NOW(3)) DIV 1000
             WHERE id = ?`,
            [Metadata.rowCount, TrueFalse.True, DatasetProcessingStatus.PROCESSED, DatasetId]
        );

        // Skip the quota bump when Python couldn't report a parquet size (null) or returned 0
        // — nothing meaningful to charge against the user. MySQL does the BIGINT addition
        // server-side so a number parameter is fine here (a single parquet is well inside
        // Number.MAX_SAFE_INTEGER).
        if (IngestedFileSize !== null && IngestedFileSize > 0) {
            const [quotaResult] = await connection.execute<ResultSetHeader>(
                `UPDATE T_USER_STORAGE
                 SET used_storage = used_storage + ?
                 WHERE user_id = ?`,
                [IngestedFileSize, UserId]
            );

            if (quotaResult.affectedRows === 0) {
                // No quota row means registration never set one up. Don't fail processing
                // over it — just surface it so an operator can backfill the row.
                await Logger.Info(
                    `User ${UserId} has no T_USER_STORAGE row; ingested size not added to used_storage.`,
                    String(UserId)
                );
            }
        }

        await DatasetBusiness.InsertIntoDatasetHistory(
            connection,
            DatasetId,
            DatasetActionType.DATASET_PROCESSING_COMPLETED,
            "Dataset has been processed."
        );

        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}


/* Caller function from DatasetProcessingJob that handles the processing of a dataset */
async function ProcessDataset(DatasetId: number): Promise<void> {
    try {
        const pool = await ConnectionPool;

        const [rows] = await pool.query<DatasetRowForProcessing[]>(
            `SELECT id, dataset_uid, extension, created_by FROM T_DATASET WHERE id = ? LIMIT 1`,
            [DatasetId]
        );

        if (rows.length === 0) {
            await Logger.Error(`Dataset ${DatasetId} not found while processing.`);
            return;
        }

        const dataset = rows[0];

        await MarkStarted(DatasetId);

        const sourcePath = BuildRawFilePath(dataset.dataset_uid, dataset.extension);
        const targetPath = BuildIngestFilePath(dataset.dataset_uid);

        const metadataResponse = await RunPython<DatafileMetadata>(
            "GetFileMetadata",
            { FilePath: sourcePath },
            ProcessingTimeoutMs
        );

        if (!metadataResponse.success || metadataResponse.data === null || metadataResponse.data === undefined) {
            throw new Error(`Python returned error (GetFileMetadata): ${metadataResponse.message}`);
        }

        const conversionResponse = await RunPython<boolean>(
            "ConvertToParquet",
            { SourcePath: sourcePath, TargetPath: targetPath },
            ProcessingTimeoutMs
        );

        if (!conversionResponse.success) {
            throw new Error(`Python returned error (ConvertToParquet): ${conversionResponse.message}`);
        }

        // Stat the parquet after conversion so the quota bump reflects the actual bytes on
        // disk. Best-effort via SafeGetFileSize: on failure it logs and hands back null, and
        // PersistMetadata then skips the quota update instead of failing processing.
        const ingestedFileSize = await SafeGetFileSize(targetPath, `Dataset ${DatasetId} ingested parquet`);

        await PersistMetadata(
            DatasetId,
            Number(dataset.created_by),
            ingestedFileSize,
            metadataResponse.data
        );

        await Logger.Info(
            `Dataset ${DatasetId} processed (${metadataResponse.data.rowCount} rows, ${metadataResponse.data.columnInfo.length} columns, parquet at ${targetPath}).`
        );
    } catch (error) {
        await MarkFailed(DatasetId);
        await Logger.Error(`Dataset ${DatasetId} processing failed.`, error);
    }
}


/* Job tick function that is called by the worker to process datasets in the queue. */
export async function DatasetProcessingTick(): Promise<void> {
    const channel = GetRabbitMqChannel();
    await channel.assertQueue(DatasetProcessingQueue, { durable: true });

    while (true) {
        await ProcessingSemaphore.Acquire();

        const message = await channel.get(DatasetProcessingQueue, { noAck: false });

        if (message === false) {
            ProcessingSemaphore.Release();
            break;
        }

        ActiveJobCount += 1;

        void (async () => {
            try {
                const payload = JSON.parse(message.content.toString()) as { datasetId?: number };
                const datasetId = Number(payload?.datasetId);

                if (!Number.isFinite(datasetId) || datasetId <= 0) {
                    await Logger.Error(`DatasetProcessing: invalid payload '${message.content.toString()}'`);
                    channel.ack(message);
                    return;
                }

                await ProcessDataset(datasetId);
                channel.ack(message);
            } catch (error) {
                await Logger.Error("DatasetProcessing: tick error.", error);
                // Discard rather than requeue so a poisoned message cannot loop forever; the
                // dataset row is already flipped to FAILED by MarkFailed in ProcessDataset's
                // inner catch.
                channel.nack(message, false, false);
            } finally {
                ActiveJobCount -= 1;
                ProcessingSemaphore.Release();
            }
        })();
    }
}
