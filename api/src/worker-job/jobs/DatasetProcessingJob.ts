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


// Limits how many datasets are processed at the same time
const ProcessingSemaphore = new Semaphore(MaxParallelProcessing);

// Number of datasets being processed right now
let ActiveJobCount = 0;

// Shows this queue on the Processing page
QueueRegistry.Register({
    DisplayName: "Dataset Processing",
    QueueName: DatasetProcessingQueue,
    MaxParallel: MaxParallelProcessing,
    GetProcessingCount: () => ActiveJobCount
});



/* Marks the dataset as PROCESSING and adds a history row in one transaction. */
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


/* Marks the dataset as FAILED and adds a history row in one transaction. */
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


/* Saves the columns and row count, marks the dataset PROCESSED, adds the parquet size
   to the user's used storage and adds a history row, all in one transaction. */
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

        // Removes columns from an earlier run so a reprocess doesn't duplicate them
        await connection.execute(`DELETE FROM T_COLUMN WHERE dataset_id = ?`, [DatasetId]);

        // Inserts all columns in one query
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

        // Marks the dataset PROCESSED with its row count and timings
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

        // Adds the parquet size to the user's used storage (skipped if the size is unknown or 0)
        if (IngestedFileSize !== null && IngestedFileSize > 0) {
            const [quotaResult] = await connection.execute<ResultSetHeader>(
                `UPDATE T_USER_STORAGE
                 SET used_storage = used_storage + ?
                 WHERE user_id = ?`,
                [IngestedFileSize, UserId]
            );

            if (quotaResult.affectedRows === 0) {
                // Missing quota row: logs it and continues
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


/* Processes one dataset: reads its metadata, converts it to parquet and saves the results.
   On any error the dataset is marked FAILED. */
async function ProcessDataset(DatasetId: number): Promise<void> {
    try {
        const pool = await ConnectionPool;

        // Loads the dataset row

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

        // Reads column metadata from the raw file
        const metadataResponse = await RunPython<DatafileMetadata>(
            "GetFileMetadata",
            { FilePath: sourcePath },
            ProcessingTimeoutMs
        );

        if (!metadataResponse.success || metadataResponse.data === null || metadataResponse.data === undefined) {
            throw new Error(`Python returned error (GetFileMetadata): ${metadataResponse.message}`);
        }

        // Converts the raw file to parquet
        const conversionResponse = await RunPython<boolean>(
            "ConvertToParquet",
            { SourcePath: sourcePath, TargetPath: targetPath },
            ProcessingTimeoutMs
        );

        if (!conversionResponse.success) {
            throw new Error(`Python returned error (ConvertToParquet): ${conversionResponse.message}`);
        }

        // Reads the parquet size (null skips the quota update)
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


/* Called on every worker tick. Takes messages from the queue while slots are free
   and processes each dataset in the background. */
export async function DatasetProcessingTick(): Promise<void> {
    const channel = GetRabbitMqChannel();
    await channel.assertQueue(DatasetProcessingQueue, { durable: true });

    while (true) {
        await ProcessingSemaphore.Acquire();

        const message = await channel.get(DatasetProcessingQueue, { noAck: false });

        // Stops when the queue is empty
        if (message === false) {
            ProcessingSemaphore.Release();
            break;
        }

        ActiveJobCount += 1;

        // Processes the dataset without blocking the loop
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
                // Drops the message instead of requeueing, so a bad message can't loop forever
                channel.nack(message, false, false);
            } finally {
                ActiveJobCount -= 1;
                ProcessingSemaphore.Release();
            }
        })();
    }
}
