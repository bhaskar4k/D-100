import { RedisConnection } from "../config/RedisConfig";

// Single entry point for plain key/value Redis access. Callers pass strings; anything
// structured should be JSON.stringify'd before Add and JSON.parse'd after Get.
export class RedisCaching {
    // Stores Value under Key. With TtlSeconds the key expires after that many seconds;
    // without it the key never expires.
    static async Add(Key: string, Value: string, TtlSeconds?: number): Promise<void> {
        const redis = await RedisConnection;

        if (TtlSeconds !== undefined) {
            await redis.set(Key, Value, { EX: TtlSeconds });
        } else {
            await redis.set(Key, Value);
        }
    }

    // Returns the value stored under Key, or null when the key is missing or expired.
    static async Get(Key: string): Promise<string | null> {
        const redis = await RedisConnection;
        return await redis.get(Key);
    }

    // Adds Member to the set stored under Key (creating the set if needed). With TtlSeconds
    // the whole set's expiry is reset to that many seconds after the add.
    static async AddToSet(Key: string, Member: string, TtlSeconds?: number): Promise<void> {
        const redis = await RedisConnection;
        await redis.sAdd(Key, Member);

        if (TtlSeconds !== undefined) {
            await redis.expire(Key, TtlSeconds);
        }
    }

    // Returns how many members the set under Key has; 0 when the key is missing.
    static async CountSet(Key: string): Promise<number> {
        const redis = await RedisConnection;
        return await redis.sCard(Key);
    }

    // Deletes one or more keys and returns how many were actually removed.
    static async Delete(Keys: string | string[]): Promise<number> {
        const keys = Array.isArray(Keys) ? Keys : [Keys];

        if (keys.length === 0) {
            return 0;
        }

        const redis = await RedisConnection;
        return await redis.del(keys);
    }
}
