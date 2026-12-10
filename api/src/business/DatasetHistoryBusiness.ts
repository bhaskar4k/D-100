import { ConnectionPool } from "../data-access-layer/database";
import {
    DatasetHistoryRow,
    MissingValueHandlingHistoryItem,
    StrategyNameRow
} from "../entity/DatasetHistoryEntity";
import { CommonBusiness } from "./CommonBusiness";
import { DatasetColumnActionType } from "../enum/DatasetActionType";
import { SafeJsonParse } from "../util/JsonUtil";
import {
    ExtractReplacementStrategyEnumFromExtraData,
    StripReplacementStrategyFromExtraData
} from "../util/audit/MissingValueHandling";
import { NormalizeColumnState } from "../util/audit/Common";
import { ColumnStateEntity } from "../entity/audit/Common";
import { Status } from "../enum/CommonEnum";


export class DatasetHistoryBusiness {
    /* Returns the missing-value handling history of a dataset the user owns.
       Adds the strategy's display name and converts datatype ids to names. */
    static async DoGetMissingValueHandlingColumnHistory(
        UserId: number,
        DatasetUid: string
    ): Promise<MissingValueHandlingHistoryItem[] | string> {
        const datasetIdOrError = await CommonBusiness.ResolveDatasetOwnership(DatasetUid, UserId, Status.Active);
        if (typeof datasetIdOrError === "string") {
            return datasetIdOrError;
        }
        const datasetId = datasetIdOrError;

        const pool = await ConnectionPool;

        // Reads history rows with the column name (LEFT JOIN keeps rows of deleted columns)
        const [rows] = await pool.query<DatasetHistoryRow[]>(
            `SELECT h.id,
                    h.dataset_id,
                    h.action_type,
                    c.column_name,
                    h.previous_state,
                    h.current_state,
                    h.extra_data,
                    h.is_active,
                    h.created_on
             FROM T_DATASET_COLUMN_HISTORY h
             LEFT JOIN T_COLUMN c ON c.id = h.column_id
             WHERE h.dataset_id = ?
               AND h.action_type = ?
               AND h.is_active = 1
             ORDER BY h.created_on DESC, h.id DESC`,
            [datasetId, DatasetColumnActionType.MISSING_VALUE_HANDLING]
        );

        // Parses each row's JSON and pulls the strategy enum from extra_data
        const parsedRows = rows.map(row => {
            const previousState = SafeJsonParse<ColumnStateEntity>(row.previous_state);
            const currentState = SafeJsonParse<ColumnStateEntity>(row.current_state);
            const extraData = row.extra_data ? SafeJsonParse(row.extra_data) : null;
            const strategyEnum = ExtractReplacementStrategyEnumFromExtraData(extraData);
            return { row, previousState, currentState, extraData, strategyEnum };
        });

        const strategyEnums = Array.from(
            new Set(
                parsedRows
                    .map(entry => entry.strategyEnum)
                    .filter((value): value is string => value !== null)
            )
        );

        // Looks up all strategy names in one query (inactive strategies included)
        const strategyNameByEnum = new Map<string, string>();
        if (strategyEnums.length > 0) {
            const placeholders = strategyEnums.map(() => "?").join(", ");
            const [strategyRows] = await pool.query<StrategyNameRow[]>(
                `SELECT replacment_strategy_enum, replacement_strategy_name
                 FROM t_missing_value_replacement_strategy_master
                 WHERE replacment_strategy_enum IN (${placeholders})`,
                strategyEnums
            );
            for (const row of strategyRows) {
                strategyNameByEnum.set(row.replacment_strategy_enum, row.replacement_strategy_name);
            }
        }

        return parsedRows.map(({ row, previousState, currentState, extraData, strategyEnum }) => ({
            id: Number(row.id),
            actionType: row.action_type,
            columnName: row.column_name,
            previousState: NormalizeColumnState(previousState),
            currentState: NormalizeColumnState(currentState),
            extraData: StripReplacementStrategyFromExtraData(extraData),
            // Falls back to the enum value if the strategy row is gone
            replacement_strategy_name: strategyEnum
                ? (strategyNameByEnum.get(strategyEnum) ?? strategyEnum)
                : null,
            isActive: Number(row.is_active),
            createdOn: row.created_on,
        }));
    }
}
