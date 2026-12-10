import { ExecuteTMenuMasterScript } from "./TMenuMasterRunner";
import { ExecuteTUserMasterScript } from "./TUserMasterRunner";
import { ExecuteTDatasetScript } from "./TDatasetRunner";
import { ExecuteTColumnScript } from "./TColumnRunner";
import { ExecuteTDeletedDatasetScript } from "./TDeletedDatasetRunner";
import { ExecuteTLogScript } from "./TLogRunner";
import { ExecuteTMissingValueReplacementStrategyScript } from "./TMissingValueReplacementStrategyRunner";
import { ExecuteTDatasetColumnHistoryScript } from "./TDatasetColumnHistoryRunner";
import { ExecuteTDatasetHistoryScript } from "./TDatasetHistoryRunner";
import { ExecuteTDatasetVersionScript } from "./TDatasetVersionRunner";
import { ExecuteTStorageMasterScript } from "./TStorageMasterRunner";
import { ExecuteTUserStorageScript } from "./TUserStorageRunner";

/* Creates every table that doesn't exist yet. */
export async function CreateTables(): Promise<void> {
    console.log("=====================================================");
    console.log(" Started :: Creating Tables\n");

    await ExecuteTMenuMasterScript();
    await ExecuteTUserMasterScript();
    await ExecuteTDatasetScript();
    await ExecuteTDeletedDatasetScript();
    await ExecuteTColumnScript();
    await ExecuteTLogScript();
    await ExecuteTMissingValueReplacementStrategyScript();
    await ExecuteTDatasetHistoryScript();
    await ExecuteTDatasetColumnHistoryScript();
    await ExecuteTDatasetVersionScript();
    await ExecuteTStorageMasterScript();
    await ExecuteTUserStorageScript();

    console.log("\n Finished :: Creating Tables");
    console.log("=====================================================\n");
}