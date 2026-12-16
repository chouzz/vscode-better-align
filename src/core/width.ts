/**
 * Calculate the monospace visual display width of a Unicode code point.
 *
 * Returns:
 * - 0 for combining diacritical marks and zero-width formatting characters
 * - 2 for East Asian Wide / Fullwidth characters (CJK, Hangul, Kana, fullwidth forms, common emoji)
 * - 1 for standard narrow characters
 */
export function codePointWidth(cp: number): number {
    // Control characters and zero-width characters
    if (
        cp === 0 ||
        (cp >= 0x0300 && cp <= 0x036f) || // Combining Diacritical Marks
        (cp >= 0x1ab0 && cp <= 0x1aff) || // Combining Diacritical Marks Extended
        (cp >= 0x1dc0 && cp <= 0x1dff) || // Combining Diacritical Marks Supplement
        (cp >= 0x200b && cp <= 0x200f) || // Zero-width space / joiners / directional marks
        (cp >= 0x20d0 && cp <= 0x20ff) || // Combining Diacritical Marks for Symbols
        (cp >= 0xfe00 && cp <= 0xfe0f) || // Variation Selectors
        (cp >= 0xfe20 && cp <= 0xfe2f) || // Combining Half Marks
        cp === 0xfeff // BOM / ZWNBSP
    ) {
        return 0;
    }

    // East Asian Wide and Fullwidth ranges
    if (
        (cp >= 0x1100 && cp <= 0x115f) || // Hangul Jamo
        cp === 0x2329 ||
        cp === 0x232a ||
        (cp >= 0x2e80 && cp <= 0xa4cf && cp !== 0x303f) || // CJK Radicals .. Yi
        (cp >= 0xac00 && cp <= 0xd7a3) || // Hangul Syllables
        (cp >= 0xf900 && cp <= 0xfaff) || // CJK Compatibility Ideographs
        (cp >= 0xfe10 && cp <= 0xfe19) || // Vertical Forms
        (cp >= 0xfe30 && cp <= 0xfe6f) || // CJK Compatibility Forms
        (cp >= 0xff00 && cp <= 0xff60) || // Fullwidth Forms
        (cp >= 0xffe0 && cp <= 0xffe6) || // Fullwidth Symbol Variants
        (cp >= 0x1f300 && cp <= 0x1faff) || // Emoji & Pictographs
        (cp >= 0x20000 && cp <= 0x3fffd) // CJK Extension B..G and Tertiary Ideographic Plane
    ) {
        return 2;
    }

    return 1;
}

/**
 * Compute the visual column width of a string in a monospace editor.
 */
export function displayWidth(text: string, tabSize = 4): number {
    let width = 0;
    for (const ch of text) {
        if (ch === '\t') {
            const step = tabSize > 0 ? tabSize : 4;
            width += step - (width % step);
            continue;
        }
        const cp = ch.codePointAt(0);
        if (cp !== undefined) {
            width += codePointWidth(cp);
        }
    }
    return width;
}

/**
 * Snap a 0-based visual column up to the nearest tab stop (multiple of tabSize).
 */
export function snapToTabStop(column: number, tabSize = 4): number {
    const step = tabSize > 0 ? tabSize : 4;
    if (column <= 0) {
        return 0;
    }
    return Math.ceil(column / step) * step;
}
