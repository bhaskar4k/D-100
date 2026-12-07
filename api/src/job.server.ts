import "dotenv/config";
import { WorkerJobManager } from "./worker-job/WorkerJobManager";
import { RegisterWorkerJobs } from "./worker-job/WorkerJobRegistry";
import { Logger } from "./log/Logger";
import { InitializeJobInfrastructure } from "./service-initializer/JobService";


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
