/**
 * An option a property loads, by its label and its value, which shows the value by the label.
 */
export type LoadedOption = {
    /**
     * The text of the option.
     */
    label: string,
    /**
     * The value it stands for.
     */
    value: unknown
};