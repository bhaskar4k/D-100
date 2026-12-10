import { RowDataPacket } from "mysql2";
import { NormalizedColumnStateEntity } from "./audit/Common";

export interface DatasetHistoryRow extends RowDataPacket {
    id: number;
    dataset_id: number;
    action_type: string;
    column_name: string | null;
    previous_state: string;
    current_state: string;
    extra_data: string | null;
    is_active: number;
    created_on: Date | string;
}

// One missing-value handling history item as returned to the client
export interface MissingValueHandlingHistoryItem {
    id: number;
    actionType: string;
    columnName: string | null;
    previousState: NormalizedColumnStateEntity | null;
    currentState: NormalizedColumnStateEntity | null;
    extraData: unknown;
    replacement_strategy_name: string | null;
    isActive: number;
    createdOn: Date | string;
}

export interface DatasetOwnerIdRow extends RowDataPacket {
    id: number;
    created_by: number;
    is_active: number;
}

export interface StrategyNameRow extends RowDataPacket {
    replacment_strategy_enum: string;
    replacement_strategy_name: string;
}