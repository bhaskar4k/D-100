import { Logger } from "../log/Logger";

export type WorkerJobTask = () => void | Promise<void>;

// Runs a task on a fixed interval; skips a tick while the last one runs, and logs task errors
export class WorkerJob {
    private Timer: NodeJS.Timeout | null = null;
    private Running = false;
    private InFlight = false;

    constructor(
        private readonly Name: string,
        private readonly IntervalMs: number,
        private readonly Task: WorkerJobTask,
        // Runs once at startup, before the first interval
        private readonly RunImmediately: boolean = false
    ) {}

    /* Returns the job's name. */
    GetName(): string {
        return this.Name;
    }

    /* Returns whether the job has been started. */
    IsRunning(): boolean {
        return this.Running;
    }

    /* Starts running the task on its interval. */
    Start(): void {
        if (this.Running) return;
        this.Running = true;

        void Logger.Info(`Worker job '${this.Name}' started (interval ${this.IntervalMs}ms).`);

        if (this.RunImmediately) {
            void this.Tick();
        }

        this.Timer = setInterval(() => void this.Tick(), this.IntervalMs);
    }

    /* Stops the job, waiting up to 5 seconds for a running tick to finish. */
    async Stop(): Promise<void> {
        if (!this.Running) return;
        this.Running = false;

        if (this.Timer !== null) {
            clearInterval(this.Timer);
            this.Timer = null;
        }

        // Waits for a running tick to finish
        const DeadlineMs = Date.now() + 5000;
        while (this.InFlight && Date.now() < DeadlineMs) {
            await new Promise((Resolve) => setTimeout(Resolve, 50));
        }

        void Logger.Info(`Worker job '${this.Name}' stopped.`);
    }

    /* Runs the task once, unless the previous run is still going. */
    private async Tick(): Promise<void> {
        if (this.InFlight) return;
        this.InFlight = true;

        try {
            await this.Task();
        } catch (error) {
            await Logger.Error(`Worker job '${this.Name}' tick failed.`, error);
        } finally {
            this.InFlight = false;
        }
    }
}
