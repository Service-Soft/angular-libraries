import { BookkeepingLink } from '@service-soft/ngx-bookkeeping/api';

import { EBilanzFindingTarget } from './e-bilanz-finding-target.model';

/**
 * A finding of the E-Bilanz as it shows.
 */
export type EBilanzFindingView = {
    /**
     * What it is about: the label of its position, the number of an account, or the whole E-Bilanz.
     */
    subject: string,
    /**
     * The element name of its position, shown after its label, or an empty string when the subject is the name already.
     */
    detail: string,
    /**
     * What needs to change, in the language of the api.
     */
    message: string,
    /**
     * The element it is about, or undefined when the E-Bilanz doesn't show it.
     */
    target: EBilanzFindingTarget | undefined,
    /**
     * The href of that element on the page, or an empty string for none.
     */
    href: string,
    /**
     * The route of the journal, where what it needs is fixed, like the opening balances, or undefined for none.
     */
    journalLink: BookkeepingLink | undefined
};