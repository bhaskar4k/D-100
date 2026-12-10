import { ConnectionPool } from "../data-access-layer/database";
import { LogType } from "../enum/LogType";

const MaxMessageLength = 10000;


/* Returns the user id for the log, or null for guests (id 0) and invalid ids. */
function NormalizeUserId(UserId?: number | string | null): number | null {
    const id = Number(UserId);
    return UserId !== null && UserId !== undefined && Number.isFinite(id) && id > 0 ? id : null;
}

/* Returns the error's stack trace, or its text if it isn't an Error. */
function DescribeError(Error_: unknown): string {
    if (Error_ instanceof Error) {
        return Error_.stack ?? `${Error_.name}: ${Error_.message}`;
    }

    return String(Error_);
}


// Writes logs to T_LOG. Logging never throws, so a failed log can't break a request
export class Logger {
    /* Writes an info log. */
    static async Info(Message: string, CreatedBy?: number | string | null): Promise<void> {
        // console.log(`[INFO] ${Message}`);
        await Logger.Write(LogType.Info, Message, CreatedBy);
    }

    /* Writes an error log, with the error's stack trace when given. */
    static async Error(Message: string, Error_?: unknown, CreatedBy?: number | string | null): Promise<void> {
        const full = Error_ === undefined ? Message : `${Message}\n${DescribeError(Error_)}`;

        // console.error(`[ERROR] ${full}`);
        await Logger.Write(LogType.Error, full, CreatedBy);
    }

    /* Inserts the log row; on failure prints to the console instead. */
    private static async Write(Type: LogType, Message: string, CreatedBy?: number | string | null): Promise<void> {
        try {
            const pool = await ConnectionPool;

            await pool.execute(
                `INSERT INTO T_LOG (log_type, log_message, created_by) VALUES (?, ?, ?)`,
                [Type, Message.slice(0, MaxMessageLength), NormalizeUserId(CreatedBy)]
            );
        } catch (error) {
            console.error("[LOGGER] Failed to write log to database:", error);
        }
    }
}
