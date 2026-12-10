import "dotenv/config";
import app from "./app";
import { Logger } from "./log/Logger";
import { InitializeApiInfrastructure } from "./service-initializer/ApiService";


const PORT = Number(process.env.PORT) || 3000;
const API_SERVER_URL = process.env.API_SERVER_URL || "http://localhost";


/* Sets up the infrastructure and starts the API server. Exits if startup fails. */
async function StartApiServer(): Promise<void> {
    try {
        await InitializeApiInfrastructure();

        app.listen(PORT, () => {
            console.log(`✅ API Server Running At ${API_SERVER_URL}:${PORT}`);
            void Logger.Info(`API Server started on port ${PORT}.`);
        });
    } catch (error) {
        console.error("❌ API Server failed to start:", error);
        process.exit(1);
    }
}

StartApiServer();
