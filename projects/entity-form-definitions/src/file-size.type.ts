/**
 * The size of a file: a number and a unit, like '500kb' or '10mb'.
 */
export type FileSize = `${number}b` | `${number}kb` | `${number}mb` | `${number}gb`;