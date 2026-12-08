// Caps how many jobs run concurrently. Each worker job keeps its own instance at module
// level, so a slot held by a job launched on tick N is still held when tick N+1 fires.
export class Semaphore {
    private Available: number;
    private readonly Waiters: Array<() => void> = [];

    constructor(private readonly Max: number) {
        this.Available = Max;
    }

    async Acquire(): Promise<void> {
        if (this.Available > 0) {
            this.Available -= 1;
            return;
        }
        await new Promise<void>((Resolve) => this.Waiters.push(Resolve));
    }

    Release(): void {
        const Next = this.Waiters.shift();
        if (Next) {
            Next();
            return;
        }
        if (this.Available < this.Max) {
            this.Available += 1;
        }
    }
}
