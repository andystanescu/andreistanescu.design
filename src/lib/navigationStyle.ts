export const navigationStyles = ["default", "masthead", "islands", "menu-first", "floating-rail", "full-screen-index", "hanging-tab"] as const;
export type NavigationStyle = typeof navigationStyles[number];
export function isNavigationStyle(value: unknown): value is NavigationStyle { return typeof value === "string" && (navigationStyles as readonly string[]).includes(value); }
