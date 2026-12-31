/**
 * A regular expression as a definition holds it, like `{ source: '^[A-Z]{2}', flags: 'i' }` for `/^[A-Z]{2}/i`.
 */
export type SerializedRegExp = {
    /**
     * The pattern, the `source` of the RegExp.
     */
    source: string,
    /**
     * Its flags, the `flags` of the RegExp, empty for none.
     */
    flags: string
};