import { StepsOrientation } from './steps-orientation.type';

/**
 * Where the parts of a step go: by the orientation of the steps joined by a line, or the one of every card.
 */
export type StepLayout = StepsOrientation | 'cards';