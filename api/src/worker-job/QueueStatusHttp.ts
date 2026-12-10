import http from "http";
import { GetRabbitMqChannel } from "../config/RabbitMqConfig";
import { QueueRegistry } from "./QueueRegistry";
import { Logger } from "../log/Logger";
import { QueueStatus } from "../entity/ProcessingEntity";


const JobHttpHost = process.env.JOB_HTTP_HOST || "127.0.0.1";
const JobHttpPort = Number(process.env.JOB_HTTP_PORT) || 3100;
const JobStatusEndpoint = "/" + process.env.JOB_STATUS_ENDPOINT || "/queue-status";


/* Returns each registered queue's waiting and running job counts. */
async function GetQueueStatus(): Promise<QueueStatus[]> {
    const channel = GetRabbitMqChannel();
    const descriptors = QueueRegistry.GetAll();
    const results: QueueStatus[] = [];

    for (const Q of descriptors) {
        // Reads how many messages are waiting in the queue
        let inQueue = 0;

        try {
            const info = await channel.assertQueue(Q.QueueName, { durable: true });
            inQueue = info.messageCount;
        } catch (error) {
            await Logger.Error(`QueueStatus HTTP: assertQueue failed for '${Q.QueueName}'.`, error);
        }

        results.push({
            displayName: Q.DisplayName,
            inQueue,
            processing: Q.GetProcessingCount(),
            maxParallel: Q.MaxParallel
        });
    }

    return results;
}


/* Starts the job server's HTTP endpoint that returns queue status to the api. */
export function StartQueueStatusHttpServer(): http.Server {
    const server = http.createServer(async (req, res) => {
        if (req.method === "GET" && req.url === JobStatusEndpoint) {
            try {
                const data = await GetQueueStatus();
                res.writeHead(200, { "Content-Type": "application/json" });
                res.end(JSON.stringify(data));
            } catch (error) {
                await Logger.Error("QueueStatus HTTP: request failed.", error);
                res.writeHead(500, { "Content-Type": "application/json" });
                res.end(JSON.stringify({ error: "internal" }));
            }
            return;
        }

        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "not found" }));
    });

    server.listen(JobHttpPort, JobHttpHost, () => {
        console.log(`✅ Job Server Running At http://${JobHttpHost}:${JobHttpPort}`);
        void Logger.Info(`Job Server Running At ${JobHttpHost}:${JobHttpPort}.`);
    });

    // Closes the server on shutdown so the port is freed quickly
    const closeServer = (signal: string) => {
        console.log(`Job Status HTTP: closing on ${signal}...`);
        server.close(() => {
            void Logger.Info("Job Status HTTP stopped.");
        });
    };
    process.once("SIGINT", () => closeServer("SIGINT"));
    process.once("SIGTERM", () => closeServer("SIGTERM"));

    return server;
}
