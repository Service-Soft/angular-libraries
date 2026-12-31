import { EntityActionCallout, EntityClass } from '@service-soft/ngx-entity/entity';
import { ButtonColor } from '@service-soft/ui/button';

/**
 * What the dialog of the form of an action gets.
 */
export type EntityActionFormData<A extends object> = {
    /**
     * The class of the values.
     */
    entity: EntityClass<A>,
    /**
     * The heading.
     */
    title: string,
    /**
     * The text below the heading, one paragraph per item.
     */
    paragraphs: string[],
    /**
     * The values the form starts with.
     */
    values: Partial<A>,
    /**
     * The submit button, the label of the action.
     */
    submitLabel: string,
    /**
     * The color of the submit button, else the color of provideButtonConfig.
     */
    submitColor: ButtonColor | undefined,
    /**
     * The boxes below the paragraphs.
     */
    callouts: EntityActionCallout[],
    /**
     * The button that closes the form without running the action.
     */
    cancelLabel: string,
    /**
     * Whether Cancel asks before the values the user changed are lost.
     */
    confirmDiscard: boolean,
    /**
     * Runs the action with the values, after its question. Resolves with whether it ran, false when the user didn't
     * confirm, and rejects with the error of the action.
     */
    submit: (values: Partial<A>) => Promise<boolean>
};