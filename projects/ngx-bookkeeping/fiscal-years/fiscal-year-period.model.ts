import { inject } from '@angular/core';
import { BOOKKEEPING_CONFIG } from '@service-soft/ngx-bookkeeping/api';
import { Property } from '@service-soft/ngx-entity/entity';

import { FiscalYearFormService } from './fiscal-year-form.service';

/**
 * The period of a fiscal year, as the first step of adding it asks for it. The first fiscal year of the books asks for
 * its first day, and its last, which the api proposes without one. A later one follows the last fiscal year, so it only
 * asks for its last day. Either ends at most the months the api allows after its first.
 */
export class FiscalYearPeriod {
    /**
     * Its first day, as the date inputs hold it: the one the user gives for the first fiscal year of the books, else the
     * day after the last fiscal year, which the api proposes.
     */
    @Property.date({
        displayName: () => inject(BOOKKEEPING_CONFIG).labels.fiscalYears.start,
        description: () => inject(BOOKKEEPING_CONFIG).labels.fiscalYears.firstStartHint,
        display: () => inject(FiscalYearFormService).isFirst(),
        defaultWidths: [6, 6, 12]
    })
    start?: Date;

    /**
     * Its last day, as the date inputs hold it.
     */
    @Property.date({
        displayName: () => inject(BOOKKEEPING_CONFIG).labels.fiscalYears.end,
        description: () => inject(FiscalYearFormService).isFirst() ? inject(BOOKKEEPING_CONFIG).labels.fiscalYears.firstEndHint : '',
        // the api proposes the last day of the first fiscal year without one
        required: () => !inject(FiscalYearFormService).isFirst(),
        before: period => inject(FiscalYearFormService).resolveMaxEnd(period.start),
        defaultWidths: [6, 6, 12]
    })
    end?: Date;
}