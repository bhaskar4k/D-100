// All Redis cache keys are built here so their format stays in one place

/* Returns the menu cache key for logged-in or guest users. */
export function GetMenuCacheKey(IsAuthenticated: boolean): string {
    return IsAuthenticated ? "MENU-AUTH" : "MENU-NONAUTH";
}
