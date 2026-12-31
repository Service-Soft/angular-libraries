import { Signal } from '@angular/core';

import { StepsOrientation } from './steps-orientation.type';
import { StepsVariant } from './steps-variant.type';

/**
 * What a step reads from the list of steps it is in.
 */
export type StepsContext = {
    /**
     * How the steps follow each other.
     */
    orientation: Signal<StepsOrientation>,
    /**
     * How the steps look.
     */
    variant: Signal<StepsVariant>,
    /**
     * The steps, in their order, which gives each one its number.
     */
    steps: Signal<readonly object[]>
};