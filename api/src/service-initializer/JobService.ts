import { ConnectionPool } from "../data-access-layer/database";
import { RedisConnection } from "../config/RedisConfig";
import { RabbitMqConnection } from "../config/RabbitMqConfig";
import { InitializeStorage } from "../config/StorageConfig";
import { CreateTables } from "../data-access-layer/script-runner/CreateTables";
import { SeedTables } from "../data-access-layer/data-seeder/SeedTables";


/* Connects the database, Redis and RabbitMQ for the job server. */
export async function InitializeJobInfrastructure(): Promise<void> {
    await ConnectionPool;
    await RedisConnection;
    await RabbitMqConnection;
}
