import { BookkeepingClosingProposalModel } from 'zibri-contract';

import { ClosingProposalLineView } from './closing-proposal-line-view.model';

/**
 * An entry proposed before closing, as it shows.
 */
export type ClosingProposalView = {
    /**
     * The proposal, to post its entry.
     */
    proposal: BookkeepingClosingProposalModel,
    /**
     * What the entry books.
     */
    text: string,
    /**
     * Who proposes it.
     */
    proposedBy: string,
    /**
     * The day it is booked on, formatted.
     */
    postingDate: string,
    /**
     * What screen readers call the button that posts it.
     */
    postLabel: string,
    /**
     * What screen readers call the table of its lines.
     */
    linesLabel: string,
    /**
     * Its lines.
     */
    lines: ClosingProposalLineView[]
};
