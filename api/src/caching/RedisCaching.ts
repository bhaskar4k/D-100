import { RedisConnection } from "../config/RedisConfig";

// Shared helpers for Redis reads and writes. Values are strings; JSON-encode objects first.
export class RedisCaching {
    /* Saves a value under the key. With TtlSeconds the key expires; without it, it never expires. */
    static async Add(Key: string, Value: string, TtlSeconds?: number): Promise<void> {
        const redis = await RedisConnection;

        if (TtlSeconds !== undefined) {
            await redis.set(Key, Value, { EX: TtlSeconds });
        } else {
            await redis.set(Key, Value);
        }
    }

    /* Returns the value under the key, or null if it's missing or expired. */
    static async Get(Key: string): Promise<string | null> {
        const redis = await RedisConnection;
        return await redis.get(Key);
    }

    /* Adds a member to the set under the key. With TtlSeconds the set's expiry is reset. */
    static async AddToSet(Key: string, Member: string, TtlSeconds?: number): Promise<void> {
        const redis = await RedisConnection;
        await redis.sAdd(Key, Member);

        if (TtlSeconds !== undefined) {
            await redis.expire(Key, TtlSeconds);
        }
    }

    /* Returns how many members the set has; 0 if it doesn't exist. */
    static async CountSet(Key: string): Promise<number> {
        const redis = await RedisConnection;
        return await redis.sCard(Key);
    }

    /* Deletes one or more keys and returns how many were removed. */
    static async Delete(Keys: string | string[]): Promise<number> {
        const keys = Array.isArray(Keys) ? Keys : [Keys];

        if (keys.length === 0) {
            return 0;
        }

        const redis = await RedisConnection;
        return await redis.del(keys);
    }
}
