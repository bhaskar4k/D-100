import { ConnectionPool } from "../data-access-layer/database";
import { RedisConnection } from "../config/RedisConfig";
import { RabbitMqConnection } from "../config/RabbitMqConfig";
import { InitializeStorage } from "../config/StorageConfig";
import { CreateTables } from "../data-access-layer/script-runner/CreateTables";
import { SeedTables } from "../data-access-layer/data-seeder/SeedTables";


export async function InitializeApiInfrastructure(): Promise<void> {
    await ConnectionPool;
    await RedisConnection;
    await RabbitMqConnection;
    await InitializeStorage();
    await CreateTables();
    await SeedTables();
}
