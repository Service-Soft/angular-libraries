/**
 * One of the texts the field of a string offers, with a label of its own, like the name of an entity whose id the
 * property keeps. A plain string is its own label.
 */
export type StringOption = {
    /**
     * What the option shows, like 'Nextcloud'.
     */
    label: string,
    /**
     * More about the option, below its label in the list, like what it means to choose it.
     */
    description?: string,
    /**
     * The text the property takes when the option is chosen.
     */
    value: string
};