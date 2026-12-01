/**
 * A button of the filing of the E-Bilanz, and why it is disabled.
 */
export type EBilanzActionView = {
    /**
     * Whether the button is disabled: for its reason, or while something is sent.
     */
    disabled: boolean,
    /**
     * Why the button is disabled and how to enable it, or undefined while it is enabled.
     */
    reason: string | undefined,
    /**
     * The id of the reason, which describes the button.
     */
    reasonId: string
};
