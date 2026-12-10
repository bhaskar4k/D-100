import { QueueStatus } from "../entity/ProcessingEntity";
import { Logger } from "../log/Logger";


const JobStatusUrl = `http://${process.env.JOB_HTTP_HOST || "127.0.0.1"}:${Number(process.env.JOB_HTTP_PORT) || 3100}/${process.env.JOB_STATUS_ENDPOINT || 'queue-status'}`;

const JobStatusTimeoutMs = Number(process.env.JOB_STATUS_TIMEOUT_MS) || 3000;


export class ProcessingBusiness {
    /* Fetches queue status from the job server over HTTP.
       Returns an empty list if the job server can't be reached. */
    static async GetQueueStatus(): Promise<QueueStatus[]> {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), JobStatusTimeoutMs);

        try {
            const response = await fetch(JobStatusUrl, { signal: controller.signal });

            if (!response.ok) {
                await Logger.Error(`GetQueueStatus: job returned HTTP ${response.status} from ${JobStatusUrl}.`);
                return [];
            }

            const data = await response.json();
            return Array.isArray(data) ? (data as QueueStatus[]) : [];
        } catch (error) {
            await Logger.Error(`GetQueueStatus: could not reach job server at ${JobStatusUrl}.`, error);
            return [];
        } finally {
            clearTimeout(timer);
        }
    }
}
