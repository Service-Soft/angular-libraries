import { CalloutTone } from '@service-soft/ui/callout';

/**
 * A box of the form of an action, below its paragraphs, like a warning about what the action does in this case.
 */
export type EntityActionCallout = {
    /**
     * What the box says about its text, which decides its color and icon, like 'warning'. The tone of
     * provideCalloutConfig by default.
     */
    tone?: CalloutTone,
    /**
     * The heading above the text.
     */
    heading?: string,
    /**
     * The text of the box.
     */
    text: string
};