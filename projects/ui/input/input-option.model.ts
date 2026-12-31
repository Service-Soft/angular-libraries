/**
 * One of the options of a select or an autocomplete.
 */
export type InputOption<T> = {
    /**
     * What the option shows.
     */
    label: string,
    /**
     * More about the option, below its label in the list, like what it means to choose it. The input shows the label only.
     */
    description?: string,
    /**
     * The value the input takes when the option is chosen. Compared by identity.
     */
    value: T,
    /**
     * Whether the option can't be chosen.
     */
    disabled?: boolean
};