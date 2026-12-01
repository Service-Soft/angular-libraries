import { EBilanzAccountMappingModel } from 'zibri-contract';

/**
 * An account mapped to a position of its own, as the account mappings show it.
 */
export type EBilanzMappingView = {
    /**
     * The mapping.
     */
    mapping: EBilanzAccountMappingModel,
    /**
     * The number and the name of the account.
     */
    account: string,
    /**
     * The position of a credit balance, or an empty string for the position.
     */
    creditPosition: string,
    /**
     * The name of the button that edits it.
     */
    editLabel: string,
    /**
     * The name of the button that removes it.
     */
    removeLabel: string
};
