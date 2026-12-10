// extra_data of a missing-value handling history row: the strategy and the constant value, if any
export interface MissingValueHandlingExtraData {
    replacement_strategy: string;
    constant_value: string | null;
}
