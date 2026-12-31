import { InputTaxObjectEnd, InputTaxObjectKind } from 'zibri-contract';

/**
 * The texts of the list of what the input tax is corrected of.
 */
export type BookkeepingInputTaxObjectsLabels = {
    /**
     * What the list is called.
     */
    list: string,
    /**
     * What the list is for.
     */
    text: string,
    /**
     * That nothing is on the list.
     */
    noObjects: string,
    /**
     * The button that adds something, and the heading of its dialog.
     */
    add: string,
    /**
     * The button that adds what an open question is about.
     */
    addAsked: string,
    /**
     * The button that changes what an open question is about.
     */
    changeAsked: string,
    /**
     * The heading of the dialog of something on the list, which gets its name.
     */
    editTitle: (name: string) => string,
    /**
     * The question before something is taken off the list, which gets its name.
     */
    deleteTitle: (name: string) => string,
    /**
     * What happens to what was posted of it.
     */
    deleteText: string,
    /**
     * The label of what it is.
     */
    name: string,
    /**
     * An example of what it is.
     */
    nameHint: string,
    /**
     * The label of how it is used.
     */
    kind: string,
    /**
     * How something can be used.
     */
    kinds: Record<InputTaxObjectKind, string>,
    /**
     * Examples of what is used that way.
     */
    kindHints: Record<InputTaxObjectKind, string>,
    /**
     * The label of the whole VAT of what it cost.
     */
    tax: string,
    /**
     * What counts as the whole VAT.
     */
    taxHint: string,
    /**
     * The label of what of it was deducted.
     */
    deducted: string,
    /**
     * When nothing was.
     */
    deductedHint: string,
    /**
     * The label of how many of the same there are.
     */
    quantity: string,
    /**
     * What counts as the same.
     */
    quantityHint: string,
    /**
     * The label of the day it was used on first.
     */
    firstUsedOn: string,
    /**
     * When that day is left empty.
     */
    firstUsedOnHint: string,
    /**
     * The label of how many months it can be used.
     */
    usefulLifeMonths: string,
    /**
     * When that is left empty.
     */
    usefulLifeMonthsHint: string,
    /**
     * The label of the day the company stopped having it.
     */
    leftOn: string,
    /**
     * When that day is left empty.
     */
    leftOnHint: string,
    /**
     * That it was used on first after it was gone.
     */
    usedAfterLeft: string,
    /**
     * The label of how many of them are gone.
     */
    leftQuantity: string,
    /**
     * When that is left empty.
     */
    leftQuantityHint: string,
    /**
     * The label of how the company stopped having it.
     */
    end: string,
    /**
     * How a company can stop having something.
     */
    ends: Record<InputTaxObjectEnd, string>,
    /**
     * What each of them means.
     */
    endHints: Record<InputTaxObjectEnd, string>,
    /**
     * The column of the last day its input tax is corrected for.
     */
    correctedUntil: string,
    /**
     * The column of what is corrected in the books, and of each amount.
     */
    corrected: string,
    /**
     * The button that shows what is corrected.
     */
    corrections: string,
    /**
     * The heading of what is corrected, which gets the name.
     */
    correctionsOf: (name: string) => string,
    /**
     * What an amount above 0 and one below 0 mean.
     */
    correctionsText: string,
    /**
     * That nothing is corrected.
     */
    noCorrections: string,
    /**
     * The column of the calendar year an amount belongs to.
     */
    year: string,
    /**
     * The column of the day whose return states it.
     */
    owedOn: string,
    /**
     * The column of whether the books hold it.
     */
    status: string,
    /**
     * That they do.
     */
    posted: string,
    /**
     * That it follows as things stand.
     */
    toCome: string
};
