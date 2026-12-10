import amqplib, { ChannelModel, Channel } from "amqplib";
import "dotenv/config";
import { RedisConnection } from "./RedisConfig";

// One shared RabbitMQ connection and channel for the whole app

const Host = process.env.RABBITMQ_HOST || "localhost";
const Port = Number(process.env.RABBITMQ_PORT) || 5672;
const User = process.env.RABBITMQ_USER || "data_polish_admin";
const Password = process.env.RABBITMQ_PASSWORD || "data_polish_dev_password";
const VHost = process.env.RABBITMQ_VHOST || "/";

const Url = `amqp://${encodeURIComponent(User)}:${encodeURIComponent(Password)}@${Host}:${Port}/${encodeURIComponent(VHost === "/" ? "" : VHost)}`;

let Connection: ChannelModel | null = null;
let SharedChannel: Channel | null = null;


/* Connects to RabbitMQ and opens the shared channel. */
export async function InitializeRabbitMq(): Promise<ChannelModel> {
    console.log("=====================================================");
    console.log(" Started :: Connect RabbitMQ\n");
    console.log("⌛ Attempting To Connect RabbitMQ.");

    try {
        Connection = await amqplib.connect(Url);

        Connection.on("error", (error) => {
            console.error("RabbitMQ Connection Error:", error);
        });

        // Clears the shared connection when it closes
        Connection.on("close", () => {
            console.warn("⚠️  RabbitMQ Connection Closed.");
            Connection = null;
            SharedChannel = null;
        });

        SharedChannel = await Connection.createChannel();

        console.log("✅ RabbitMQ Connected Successfully.");
    } finally {
        console.log("\n Finished :: Connect RabbitMQ");
        console.log("=====================================================\n");
    }

    return Connection;
}


/* Returns the shared channel; throws if RabbitMQ isn't connected yet. */
export function GetRabbitMqChannel(): Channel {
    if (SharedChannel === null) {
        throw new Error("RabbitMQ channel is not initialized. Call InitializeRabbitMq() first.");
    }

    return SharedChannel;
}


/* Closes the shared channel and connection. */
export async function CloseRabbitMq(): Promise<void> {
    try {
        if (SharedChannel !== null) {
            await SharedChannel.close();
            SharedChannel = null;
        }

        if (Connection !== null) {
            await Connection.close();
            Connection = null;
        }
    } catch (error) {
        console.error("RabbitMQ Close Error:", error);
    }
}


// Connects RabbitMQ after Redis is ready
export const RabbitMqConnection = RedisConnection.then(() => InitializeRabbitMq());
