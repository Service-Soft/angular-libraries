import { ButtonVariant } from '@service-soft/ui/button';

/**
 * The button of the editor that leaves it, Cancel or Close. Internal to the editor.
 */
export type EntityEditorLeaveButton = {
    /**
     * Its text.
     */
    label: string,
    /**
     * How it is drawn: filled when it is the only button, else as text next to Save.
     */
    variant: ButtonVariant
};