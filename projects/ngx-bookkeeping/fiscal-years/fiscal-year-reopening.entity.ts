import { inject } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingFiscalYearsLabels } from '@service-soft/ngx-bookkeeping/api';
import { Property } from '@service-soft/ngx-entity/entity';

import { FiscalYearFiling } from './fiscal-year-filing.type';

// the longest reason the api takes
const MAX_REASON_LENGTH: number = 500;

/**
 * The reopening of a closed fiscal year, as the form of its closing asks for it: why it is reopened, which is required,
 * and whether it corrects accounts already filed, by whether they are, which the form is opened with. Filed, it is only
 * reopened to correct them, which the user confirms with a checkbox that has to be checked. While that isn't known, the
 * user says it, and accounts that aren't filed ask nothing. Only used by the fiscal years.
 */
export class FiscalYearReopening {
    /**
     * Whether the accounts of the fiscal year are filed, which the form is opened with.
     */
    @Property.string({ displayName: 'Filing', display: false, required: false })
    filing!: FiscalYearFiling;

    /**
     * That the reopening corrects the accounts filed, which have to be.
     */
    @Property.boolean({
        displayName: () => getLabels().forCorrection,
        display: reopening => reopening.filing === 'filed',
        mustBeChecked: reopening => reopening.filing === 'filed',
        required: false,
        defaultWidths: [12, 12, 12]
    })
    forCorrection?: boolean;

    /**
     * Whether the reopening corrects accounts filed, which the user says while it isn't known whether they are.
     */
    @Property.boolean({
        displayName: () => getLabels().forCorrectionUnknown,
        display: reopening => reopening.filing === 'unknown',
        required: false,
        defaultWidths: [12, 12, 12]
    })
    correctsFiledAccounts?: boolean;

    /**
     * Why it is reopened, the text of the reversing entries.
     */
    @Property.string({
        displayName: () => getLabels().reopenReason,
        description: () => getLabels().reopenReasonHint,
        displayStyle: 'textarea',
        maxLength: MAX_REASON_LENGTH,
        defaultWidths: [12, 12, 12]
    })
    reason!: string;
}

/**
 * Gets the texts of the fiscal years, as a text of the form runs in its injection context.
 * @returns The texts of the fiscal years.
 */
function getLabels(): BookkeepingFiscalYearsLabels {
    return inject(BOOKKEEPING_CONFIG).labels.fiscalYears;
}