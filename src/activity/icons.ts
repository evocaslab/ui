// SVG paths (24 x 24 view box) for the activity parts. Each level and tone has its own shape, so the state reads
// without colour: a circle with "i", a check, a triangle with "!", a cross, a dot, and an open ring for busy.

export const ICON_INFO = "M11 7h2v2h-2V7Zm0 4h2v6h-2v-6Zm1-9a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Z";
export const ICON_CHECK = "M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2Z";
export const ICON_WARNING = "M1 21h22L12 2 1 21Zm12-3h-2v-2h2v2Zm0-4h-2v-4h2v4Z";
export const ICON_ERROR = "M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41Z";
export const ICON_DOT = "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z";
/** A three-quarter ring: the busy spinner (it turns unless the user asked for reduced motion). */
export const ICON_BUSY = "M12 4a8 8 0 1 0 8 8h-2a6 6 0 1 1-6-6V4Z";
