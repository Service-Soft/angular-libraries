import { inject } from '@angular/core';
import { BOOKKEEPING_CONFIG } from '@service-soft/ngx-bookkeeping/api';
import { Property } from '@service-soft/ngx-entity/entity';

/**
 * The disposal of a FixedAsset, like selling or scrapping it, as its form asks for it: the day, as the date inputs hold
 * it, on which what it is still worth is posted off.
 */
export class FixedAssetDisposal {
    /**
     * The day it was disposed of, today or before. Today by default.
     */
    @Property.date({
        displayName: () => inject(BOOKKEEPING_CONFIG).labels.fixedAssets.disposalDate,
        default: () => new Date(),
        before: () => new Date()
    })
    date!: Date;

    /**
     * That the business it belongs to was sold or given up with it, which has to be for an asset like a goodwill.
     */
    @Property.boolean({
        displayName: () => inject(BOOKKEEPING_CONFIG).labels.fixedAssets.businessGivenUp,
        description: () => inject(BOOKKEEPING_CONFIG).labels.fixedAssets.businessGivenUpHint,
        display: disposal => disposal.leavesWithBusiness === true,
        mustBeChecked: disposal => disposal.leavesWithBusiness === true,
        required: false,
        defaultWidths: [12, 12, 12]
    })
    businessGivenUp?: boolean;

    /**
     * Whether the asset only leaves with the business it belongs to, which the form is opened with.
     */
    leavesWithBusiness?: boolean;
}