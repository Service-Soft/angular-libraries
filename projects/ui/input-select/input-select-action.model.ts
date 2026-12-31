import { IconDefinition } from '@service-soft/ui/icon';

/**
 * The last entry of the list of a ui-input-select, which does something else than choosing an option, like adding the
 * one that is missing.
 */
export type InputSelectAction = {
    /**
     * What it does, like "Add a country".
     */
    label: string,
    /**
     * An icon before its label, like a plus.
     */
    icon?: IconDefinition
};