// Serialized into T_DATASET_COLUMN_HISTORY.extra_data for a MISSING_VALUE_HANDLING action. Holds
// the applied strategy and, when the strategy is CONSTANT, the user-provided value — the
// bits of context that describe "what we did" rather than "what the column looked like".
export interface MissingValueHandlingExtraData {
    replacement_strategy: string;
    constant_value: string | null;
}
