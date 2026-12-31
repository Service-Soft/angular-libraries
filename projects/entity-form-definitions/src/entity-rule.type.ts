import { EntityProblem } from './entity-problem.model';

/**
 * A rule of an entity its properties can't say on their own, like debits and credits that have to be equal, with
 * messages of the type M. It gets an entity whose properties are all valid, and returns what is wrong with it, or
 * nothing.
 */
export type EntityRule<T, M extends string = string> = (entity: T) => EntityProblem<T, M>[];