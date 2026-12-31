/**
 * A callback of a definition, of any signature, as a registry keeps it by its name.
 */
// never[] for the parameters: every function is assignable to it, whatever it takes
export type Callback = (...args: never[]) => unknown;