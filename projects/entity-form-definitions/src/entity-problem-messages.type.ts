/**
 * The values of the problems P, or undefined for one without values.
 */
export type EntityProblemValues<P> = P extends unknown ? ('values' extends keyof P ? P['values'] : undefined) : undefined;

/**
 * The messages of the codes of the problems P a rule finds, each a function of the values of its problem, like
 * `{ unbalanced: ({ difference }) => $localize\`Debits and credits differ by ${difference}\` }`. M is the type of
 * a message, like the `TranslatedString` of zibri. A code that isn't a literal type has no messages, as no type can
 * say which codes there are.
 */
export type EntityProblemMessages<P extends Record<'code', string>, M extends string = string> = string extends P['code']
    ? Record<'the codes of a rule have to be literal types, like unbalanced', never>
    : { [C in P['code']]: (values: EntityProblemValues<Extract<P, Record<'code', C>>>) => M };