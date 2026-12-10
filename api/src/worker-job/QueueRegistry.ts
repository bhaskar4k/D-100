// A RabbitMQ queue shown on the Processing page
export interface QueueDescriptor {
    DisplayName: string;
    QueueName: string;
    MaxParallel: number;
    GetProcessingCount: () => number;
}

// List of queues; each job registers its queue when its file loads
export class QueueRegistry {
    private static readonly Queues: QueueDescriptor[] = [];

    /* Adds a queue, or replaces it if one with the same name is already registered. */
    static Register(Descriptor: QueueDescriptor): void {
        const existingIndex = QueueRegistry.Queues.findIndex((Q) => Q.QueueName === Descriptor.QueueName);

        if (existingIndex >= 0) {
            // Replaces the old entry (e.g. after a module reload)
            QueueRegistry.Queues[existingIndex] = Descriptor;
            return;
        }

        QueueRegistry.Queues.push(Descriptor);
    }

    /* Returns all registered queues. */
    static GetAll(): readonly QueueDescriptor[] {
        return QueueRegistry.Queues;
    }
}
