import { inject } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingFiscalYearsLabels } from '@service-soft/ngx-bookkeeping/api';
import { Property } from '@service-soft/ngx-entity/entity';
import { BookkeepingConformanceValuesModel, FiscalYearModel } from 'zibri-contract';

/**
 * A fiscal year of the books of provideBookkeepingConfig, as the FiscalYearService reads it for the table of the
 * fiscal years: its days at midnight UTC, as the api answers them. It is added and changed in dialogs of their own, as
 * the api proposes much of it, and deleted while it is `deletable`. Its texts are the ones of provideBookkeepingConfig.
 */
export class FiscalYear implements FiscalYearModel {
    /**
     * The id of the fiscal year.
     */
    @Property.string({ displayName: 'Id', format: 'uuid', omitForCreate: true, readonly: true, display: false })
    id!: string;

    /**
     * Its first day.
     */
    @Property.date({ displayName: () => getLabels().start })
    start!: Date;

    /**
     * Its last day.
     */
    @Property.date({ displayName: () => getLabels().end })
    end!: Date;

    /**
     * When it was closed, undefined or null while it is open.
     */
    @Property.date({ displayName: () => getLabels().status, omitForCreate: true, readonly: true, required: false })
    closedAt?: Date | null;

    // what the api answers beside, which the dialogs of the fiscal year read.
    /**
     * The tenant of the books.
     */
    tenantId!: string;

    /**
     * When its annual statement was started, if it was.
     */
    annualStatementStartedAt?: Date | null;

    /**
     * The conformances of its rules, like the ones of its legal form.
     */
    conformances?: string[] | null;

    /**
     * The conformances chosen beside those.
     */
    additionalConformances?: string[] | null;

    /**
     * What the conformances ask of it, by conformance.
     */
    conformanceValues?: BookkeepingConformanceValuesModel | null;

    /**
     * The average number of employees.
     */
    averageEmployees?: number | null;

    /**
     * The note below its balance sheet.
     */
    balanceSheetNote?: string | null;

    /**
     * Whether the company was founded in it.
     */
    founded?: boolean | null;

    /**
     * The size class of the company in the fiscal year before.
     */
    previousSizeClass?: string | null;

    /**
     * The sequence of its last entry, 0 for none.
     */
    lastSequence!: number;

    /**
     * How often it was reopened.
     */
    reopenings!: number;

    /**
     * Whether the api deletes it: the latest fiscal year, open, without an entry and never reopened, as a gap would
     * open or entries be lost otherwise. The FiscalYearService resolves it from all of them.
     */
    deletable?: boolean;

    /**
     * Whether it is the latest fiscal year, whose end changes, as none follows it. The FiscalYearService resolves it from
     * all of them.
     */
    isLatest?: boolean;
}

/**
 * Gets the texts of the fiscal years of the app, as a text of the table runs in its injection context.
 * @returns The texts of the fiscal years.
 */
function getLabels(): BookkeepingFiscalYearsLabels {
    return inject(BOOKKEEPING_CONFIG).labels.fiscalYears;
}