/**
 * The relations in which an entity keeps the id of another one: manyToOne, like the team of a task, among many tasks of
 * a team, and belongsToOne, like the profile that belongs to one user.
 */
export type ToOneRelation = 'manyToOne' | 'belongsToOne';