import { EnumLabels as SharedEnumLabels } from '@service-soft/entity-form-definitions';
/**
 * The labels of the members of an enum, by their values as strings, like
 * `{ [ContactTopic.OTHER]: $localize\`Something else\` }`. A member without one keeps its default label.
 */
export type EnumLabels = SharedEnumLabels;