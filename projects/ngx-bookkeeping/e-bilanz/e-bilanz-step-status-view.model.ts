/**
 * The status of a step of sending the E-Bilanz, like whether its test was accepted, below its button.
 */
export type EBilanzStepStatusView = {
    /**
     * What it says, empty for nothing.
     */
    text: string,
    /**
     * The tailwind classes of its text, like the color of an accepted test.
     */
    classes: string,
    /**
     * Its id, which describes the button of the step.
     */
    id: string
};