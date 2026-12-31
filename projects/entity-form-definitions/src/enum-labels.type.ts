/**
 * The labels of the members of an enum, by their values as strings, like `{ OTHER: 'Something else' }`. A member
 * without one keeps its default label.
 */
export type EnumLabels = Partial<Record<string, string>>;