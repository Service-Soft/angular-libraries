import { BookkeepingConformanceValuesModel } from 'zibri-contract';

import { PostingRules } from './posting-rules.model';

/**
 * An open fiscal year as the dialog that changes it shows it: its details on the first tab, and the posting rules of
 * its latest rule set on the second, saved together. The properties of its details depend on the forms of the
 * conformances, which the FiscalYearFormService adds to a class of its own.
 */
export class FiscalYearEdit extends PostingRules {
    /**
     * The id of the fiscal year.
     */
    id!: string;

    /**
     * The first day, as the date inputs hold it, which the form doesn't change.
     */
    start?: Date;

    /**
     * The last day, as the date inputs hold it, earlier for a short fiscal year.
     */
    end?: Date;

    /**
     * What the conformances ask of the fiscal year, by conformance.
     */
    conformanceValues?: BookkeepingConformanceValuesModel | null;

    /**
     * The note below the balance sheet.
     */
    balanceSheetNote?: string | null;
}