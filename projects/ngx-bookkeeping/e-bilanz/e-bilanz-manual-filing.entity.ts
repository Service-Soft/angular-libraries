import { inject } from '@angular/core';
import { BookkeepingDayUtilities, E_BILANZ_CONFIG, EBilanzFilingLabels } from '@service-soft/ngx-bookkeeping/api';
import { EntityFile, Property } from '@service-soft/ngx-entity/entity';

/**
 * An E-Bilanz filed with another program, as the form of the filing asks for it: its transmission protocol and the day
 * it was filed, which are required. The day has no default, as it is rarely the day it is recorded here, and is at
 * most today. Only used by the E-Bilanz.
 */
export class EBilanzManualFiling {
    /**
     * The transmission protocol of the program it was filed with.
     */
    @Property.file({
        displayName: () => getLabels().protocol,
        description: () => getLabels().protocolHint,
        allowedFileTypes: 'all',
        defaultWidths: [12, 12, 12]
    })
    protocol!: EntityFile;

    /**
     * The day it was filed, at most today.
     */
    @Property.date({
        displayName: () => getLabels().filedOn,
        description: () => getLabels().filedOnHint,
        before: () => BookkeepingDayUtilities.resolveLocalDate(BookkeepingDayUtilities.resolveToday()),
        defaultWidths: [12, 12, 12]
    })
    filedOn!: Date;
}

/**
 * Gets the texts of filing the E-Bilanz, as a text of the form runs in its injection context.
 * @returns The texts of filing it.
 */
function getLabels(): EBilanzFilingLabels {
    return inject(E_BILANZ_CONFIG).labels.filing;
}