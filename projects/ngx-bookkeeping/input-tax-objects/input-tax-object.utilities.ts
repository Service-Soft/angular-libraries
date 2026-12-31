import { BookkeepingDayUtilities } from '@service-soft/ngx-bookkeeping/api';
import { InputTaxObjectKind } from 'zibri-contract';

import { InputTaxObject } from './input-tax-object.entity';

/**
 * What the values of something on the list of the input tax to correct say about each other, by which its form asks for
 * some of them. Only used by the list.
 */
export abstract class InputTaxObjectUtilities {
    /**
     * Whether it is in the register of the fixed assets, which says how long it can be used and when it left.
     * @param object - The values.
     * @returns True for a fixed asset.
     */
    static isFixedAsset(object: Partial<InputTaxObject>): boolean {
        return object.fixedAssetId != undefined;
    }

    /**
     * Whether it is used only once, like goods that are sold.
     * @param object - The values.
     * @returns True for something used once.
     */
    static isUsedOnce(object: Partial<InputTaxObject>): boolean {
        return object.kind === InputTaxObjectKind.SINGLE_USE;
    }

    /**
     * Finds the day the company stopped having it: the one of the register for a fixed asset, else the one of the form.
     * @param object - The values.
     * @returns The day of the books, undefined while the company has it.
     */
    static findGoneOn(object: Partial<InputTaxObject>): Date | undefined {
        if (this.isFixedAsset(object)) {
            return object.goneOn;
        }
        return object.leftOn == undefined ? undefined : BookkeepingDayUtilities.resolveDay(object.leftOn);
    }

    /**
     * Whether only some of several may have left, which the form asks for then.
     * @param object - The values.
     * @returns True for several of the same with a day they left on.
     */
    static canLeaveInPart(object: Partial<InputTaxObject>): boolean {
        return !this.isFixedAsset(object) && object.leftOn != undefined && (object.quantity ?? 1) > 1;
    }

    /**
     * Whether it is used first after the company stopped having it, which can't be.
     * @param object - The values.
     * @returns True for days that don't fit together.
     */
    static isUsedAfterLeft(object: Partial<InputTaxObject>): boolean {
        const goneOn: Date | undefined = this.findGoneOn(object);
        return !this.isUsedOnce(object)
            && object.firstUsedOn != undefined
            && goneOn != undefined
            && BookkeepingDayUtilities.resolveDay(object.firstUsedOn) > goneOn;
    }
}
