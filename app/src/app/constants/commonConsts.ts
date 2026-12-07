export const ResponseTypeColor = {
    SUCCESS: 1,
    WARNING: 2,
    INFO: 3,
    ERROR: 4
}

export type ResponseTypeColor = typeof ResponseTypeColor[keyof typeof ResponseTypeColor];

export const JwtTokenKey = "DATA_POLISH_JWT";
export const MenuToggleFlag = "DATA_POLISH_MENU_TOGGLE";
export const DateFormat = 'dd MMM yyyy HH:mm:ss';

export const UNLIMITED_BYTES = BigInt('9223372036854775807');