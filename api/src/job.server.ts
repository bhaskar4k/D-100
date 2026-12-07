import "dotenv/config";
import { WorkerJobManager } from "./worker-job/WorkerJobManager";
import { RegisterWorkerJobs } from "./worker-job/WorkerJobRegistry";
import { Logger } from "./log/Logger";
import { InitializeJobInfrastructure } from "./service-initializer/JobService";


// Background-worker process. Owns every registered WorkerJob (DatasetProcessing,
// MissingValueHandling, Heartbeat, ...) and consumes from the RabbitMQ queues the API server
// publishes to. Started independently of api.server.ts; the two processes share DB, Redis
// and the storage folders but neither depends on the other being up.
async function StartJobServer(): Promise<void> {
    try {
        await InitializeJobInfrastructure();

        RegisterWorkerJobs();
        await WorkerJobManager.StartAll();

        // setInterval timers inside the jobs keep the event loop alive; SIGINT/SIGTERM is
        // handled by WorkerJobManager so this process shuts down cleanly on ^C or `kill`.
        console.log("✅ Job Server Running.");
        void Logger.Info("Job Server started.");
    } catch (error) {
        console.error("❌ Job Server failed to start:", error);
        process.exit(1);
    }
}

StartJobServer();
