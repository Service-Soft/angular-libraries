import { BookkeepingConformanceValuesModel } from 'zibri-contract';

/**
 * What a fiscal year holds for its statements beside the books, as its forms show it: the values the conformances
 * applying ask for, like the average number of employees of a corporation, and the note below the balance sheet. Its
 * properties depend on the forms of the conformances, which the FiscalYearFormService adds to a class of its own.
 */
export class FiscalYearDetails {
    /**
     * What the conformances ask of the fiscal year, by conformance.
     */
    conformanceValues?: BookkeepingConformanceValuesModel | null;

    /**
     * The note below the balance sheet.
     */
    balanceSheetNote?: string | null;
}