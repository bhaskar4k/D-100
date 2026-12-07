import "dotenv/config";
import { WorkerJobManager } from "./worker-job/WorkerJobManager";
import { RegisterWorkerJobs } from "./worker-job/WorkerJobRegistry";
import { StartQueueStatusHttpServer } from "./worker-job/QueueStatusHttp";
import { Logger } from "./log/Logger";
import { InitializeJobInfrastructure } from "./service-initializer/JobService";


async function StartJobServer(): Promise<void> {
    try {
        await InitializeJobInfrastructure();

        RegisterWorkerJobs();
        await WorkerJobManager.StartAll();

        StartQueueStatusHttpServer();

        console.log("✅ Job Server Running.");
        void Logger.Info("Job Server started.");
    } catch (error) {
        console.error("❌ Job Server failed to start:", error);
        process.exit(1);
    }
}

StartJobServer();
