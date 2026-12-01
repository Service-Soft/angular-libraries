/**
 * What a step of filing the E-Bilanz says once a request the user sent was answered, which the E-Bilanz shows above
 * its steps.
 */
export type EBilanzOutcome = {
    /**
     * Whether it is said, refused by the tax administration with its messages, or refused by the api.
     */
    kind: 'announcement' | 'refusal' | 'error',
    /**
     * What happened. The paragraphs of a message of the api are one per line.
     */
    message: string,
    /**
     * What the tax administration answered, none for an announcement or an error.
     */
    messages: string[],
    /**
     * Whether a record was made, after which the E-Bilanz is loaded again.
     */
    recorded: boolean
};
