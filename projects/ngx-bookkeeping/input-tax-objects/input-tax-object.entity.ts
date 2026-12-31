import { inject } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAmountUtilities, BookkeepingInputTaxObjectsLabels } from '@service-soft/ngx-bookkeeping/api';
import { Property, StringOption, ValidateCustom } from '@service-soft/ngx-entity/entity';
import { InputTaxObjectCorrectionModel, InputTaxObjectEnd, InputTaxObjectKind } from 'zibri-contract';

import { InputTaxObjectUtilities } from './input-tax-object.utilities';

// the most common first
const KINDS: InputTaxObjectKind[] = [InputTaxObjectKind.LASTING, InputTaxObjectKind.SINGLE_USE, InputTaxObjectKind.REAL_ESTATE];

const ENDS: InputTaxObjectEnd[] = [
    InputTaxObjectEnd.SOLD,
    InputTaxObjectEnd.SOLD_EXEMPT,
    InputTaxObjectEnd.TAKEN_OUT,
    InputTaxObjectEnd.UNUSABLE,
    InputTaxObjectEnd.WITH_BUSINESS
];

/**
 * Something the company bought whose input tax is corrected, as the InputTaxObjectService reads and writes it, like a
 * machine bought before the company charged VAT: the VAT of what it cost, what of it was deducted, and since when it is
 * used. Its days are the local days the date inputs show, its amounts numbers. A fixed asset takes how long it can be used
 * and the day it left from its register. Its texts are the ones of provideBookkeepingConfig.
 */
@ValidateCustom<InputTaxObject>(object => InputTaxObjectUtilities.isUsedAfterLeft(object)
    ? [{ property: 'firstUsedOn', code: 'usedAfterLeft', message: getLabels().usedAfterLeft }]
    : [])
export class InputTaxObject {
    /**
     * The id of it.
     */
    @Property.string({ displayName: 'Id', format: 'uuid', omitForCreate: true, readonly: true, display: false })
    id!: string;

    /**
     * What it is, like "Milling machine".
     */
    @Property.string({ displayName: () => getLabels().name, description: () => getLabels().nameHint, defaultWidths: [6, 6, 12] })
    name!: string;

    /**
     * How it is used, which decides over how long its input tax is corrected.
     */
    @Property.string({
        displayName: () => getLabels().kind,
        displayStyle: 'dropdown',
        options: object => resolveKindOptions(InputTaxObjectUtilities.isFixedAsset(object)),
        defaultWidths: [6, 6, 12]
    })
    kind!: InputTaxObjectKind;

    /**
     * The whole VAT of what one of it cost, deducted or not.
     */
    @Property.number({
        displayName: () => getLabels().tax,
        description: () => getLabels().taxHint,
        min: 0,
        step: BookkeepingAmountUtilities.resolveMinorUnit(undefined),
        defaultWidths: [6, 6, 12]
    })
    tax!: number;

    /**
     * What of it was deducted when it was bought.
     */
    @Property.number({
        displayName: () => getLabels().deducted,
        description: () => getLabels().deductedHint,
        min: 0,
        max: object => object.tax,
        step: BookkeepingAmountUtilities.resolveMinorUnit(undefined),
        defaultWidths: [6, 6, 12]
    })
    deducted!: number;

    /**
     * How many of the same it is, 1 for a fixed asset, which is recorded on its own.
     */
    @Property.number({
        displayName: () => getLabels().quantity,
        description: () => getLabels().quantityHint,
        display: object => !InputTaxObjectUtilities.isFixedAsset(object),
        min: 1,
        step: 1,
        defaultWidths: [6, 6, 12]
    })
    quantity!: number;

    /**
     * The day it was used on first, undefined while it isn't used yet and for something used once.
     */
    @Property.date({
        displayName: () => getLabels().firstUsedOn,
        description: () => getLabels().firstUsedOnHint,
        display: object => !InputTaxObjectUtilities.isUsedOnce(object),
        required: false,
        before: () => new Date(),
        defaultWidths: [6, 6, 12]
    })
    firstUsedOn?: Date;

    /**
     * For how many months it can be used, undefined where that is longer than its input tax is corrected.
     */
    @Property.number({
        displayName: () => getLabels().usefulLifeMonths,
        description: () => getLabels().usefulLifeMonthsHint,
        display: object => !InputTaxObjectUtilities.isUsedOnce(object) && !InputTaxObjectUtilities.isFixedAsset(object),
        required: false,
        min: 1,
        step: 1,
        defaultWidths: [6, 6, 12]
    })
    usefulLifeMonths?: number;

    /**
     * The day the company stopped having it, undefined while it has it and for a fixed asset, whose register says so.
     */
    @Property.date({
        displayName: () => getLabels().leftOn,
        description: () => getLabels().leftOnHint,
        display: object => !InputTaxObjectUtilities.isFixedAsset(object),
        required: false,
        before: () => new Date(),
        defaultWidths: [6, 6, 12]
    })
    leftOn?: Date;

    /**
     * How the company stopped having it, once it did.
     */
    @Property.string({
        displayName: () => getLabels().end,
        display: object => InputTaxObjectUtilities.findGoneOn(object) != undefined,
        displayStyle: 'dropdown',
        options: () => resolveEndOptions(),
        defaultWidths: [6, 6, 12]
    })
    end?: InputTaxObjectEnd;

    /**
     * How many of several left on that day, undefined for all of them. The others stay on the list on their own.
     */
    @Property.number({
        displayName: () => getLabels().leftQuantity,
        description: () => getLabels().leftQuantityHint,
        display: object => InputTaxObjectUtilities.canLeaveInPart(object),
        required: false,
        min: 1,
        max: object => object.quantity,
        step: 1,
        defaultWidths: [6, 6, 12]
    })
    leftQuantity?: number;

    // what the api answers beside, which the form doesn't show, of which the table shows some.
    /**
     * The day the company stopped having it, by its form or by the register of the fixed assets, as a day of the books.
     */
    @Property.date({ displayName: () => getLabels().leftOn, omitForCreate: true, readonly: true, display: false, required: false })
    goneOn?: Date;

    /**
     * The last day its input tax is corrected for, as a day of the books, undefined for something used once and while it
     * isn't used yet.
     */
    @Property.date({ displayName: () => getLabels().correctedUntil, omitForCreate: true, readonly: true, display: false, required: false })
    correctedUntil?: Date;

    /**
     * What the books corrected of its input tax so far, as a decimal string, below 0 for what was paid back.
     */
    @Property.string({ displayName: () => getLabels().corrected, omitForCreate: true, readonly: true, display: false, required: false })
    corrected?: string;

    /**
     * What is corrected of its input tax, posted or still to come, the earliest first.
     */
    corrections?: InputTaxObjectCorrectionModel[];

    /**
     * The id of the fixed asset it is, undefined for something that isn't in the register.
     */
    fixedAssetId?: string;

    /**
     * The id of the expense it was bought with, undefined for none.
     */
    expenseId?: string;
}

/**
 * Resolves how something can be used.
 * @param isFixedAsset - Whether it is a fixed asset, which isn't used only once.
 * @returns The options.
 */
function resolveKindOptions(isFixedAsset: boolean): StringOption[] {
    const { kinds, kindHints }: BookkeepingInputTaxObjectsLabels = getLabels();
    return KINDS
        .filter(kind => !isFixedAsset || kind !== InputTaxObjectKind.SINGLE_USE)
        .map(kind => ({ label: kinds[kind], description: kindHints[kind], value: kind }));
}

/**
 * Resolves how the company can stop having something.
 * @returns The options.
 */
function resolveEndOptions(): StringOption[] {
    const { ends, endHints }: BookkeepingInputTaxObjectsLabels = getLabels();
    return ENDS.map(end => ({ label: ends[end], description: endHints[end], value: end }));
}

/**
 * Gets the texts of the list of the app, as a text of the form runs in its injection context.
 * @returns The texts of the list.
 */
function getLabels(): BookkeepingInputTaxObjectsLabels {
    return inject(BOOKKEEPING_CONFIG).labels.inputTaxObjects;
}
