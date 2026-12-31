/**
 * The texts of the fixed assets, of their form and of the dialogs of their schedule and disposal, and of the action of
 * an expense that records one.
 */
export type BookkeepingFixedAssetsLabels = {
    /**
     * The button that records a new fixed asset.
     */
    add: string,
    /**
     * The label of the table of the fixed assets, which screen readers say on entering it.
     */
    list: string,
    /**
     * Shown while the books have no fixed asset.
     */
    noFixedAssets: string,
    /**
     * The label of the name of an asset.
     */
    name: string,
    /**
     * The hint below the name of an asset.
     */
    nameHint: string,
    /**
     * The hint below the asset account an asset is held on.
     */
    accountHint: string,
    /**
     * The label of the day an asset was acquired.
     */
    acquisitionDate: string,
    /**
     * The label of the cost of an asset.
     */
    cost: string,
    /**
     * The hint below the cost of an asset.
     */
    costHint: string,
    /**
     * The label of the useful life of an asset in months.
     */
    usefulLifeMonths: string,
    /**
     * The hint below the useful life of an asset.
     */
    usefulLifeMonthsHint: string,
    /**
     * The header of the column of the useful life, with the months of an asset.
     * @param months - The months.
     * @returns The text.
     */
    months: (months: number) => string,
    /**
     * Shown in the column of the useful life for an asset that doesn't wear out.
     */
    noUsefulLife: string,
    /**
     * The checkbox saying that an asset doesn't wear out.
     */
    doesNotWearOut: string,
    /**
     * The hint below the checkbox saying that an asset doesn't wear out.
     */
    doesNotWearOutHint: string,
    /**
     * The header of the column of what an asset depreciated through the last month that ended.
     */
    depreciated: string,
    /**
     * The header of the column of the book value of an asset.
     */
    bookValue: string,
    /**
     * The header of the column of the state of an asset: in use, disposed of, corrected or a correction.
     */
    status: string,
    /**
     * The state of an asset in use.
     */
    inUse: string,
    /**
     * The state of an asset disposed of, with the day.
     * @param day - The day of the disposal, written in the format of the books.
     * @returns The text.
     */
    disposedOn: (day: string) => string,
    /**
     * The state of an asset another one corrects.
     */
    corrected: string,
    /**
     * The state of an asset that corrects another one.
     */
    correction: string,
    /**
     * The heading of the dialog that shows an asset.
     * @param name - The name of the asset.
     * @returns The heading.
     */
    viewTitle: (name: string) => string,
    /**
     * The action that shows the months an asset depreciates in.
     */
    schedule: string,
    /**
     * What the action of the schedule says to screen readers, and the heading of its dialog.
     * @param name - The name of the asset.
     * @returns The text.
     */
    scheduleOf: (name: string) => string,
    /**
     * The header of the column of the last day of a month of the schedule.
     */
    month: string,
    /**
     * The header of the column of what an asset depreciates in a month.
     */
    depreciation: string,
    /**
     * Shown while the schedule of an asset couldn't be loaded.
     */
    scheduleFailed: string,
    /**
     * The action that corrects an asset.
     */
    correct: string,
    /**
     * What the action that corrects an asset says to screen readers.
     * @param name - The name of the asset.
     * @returns The text.
     */
    correctOf: (name: string) => string,
    /**
     * What the form of a correction says above its fields.
     */
    correctText: string,
    /**
     * The action that disposes of an asset.
     */
    dispose: string,
    /**
     * What the action that disposes of an asset says to screen readers, and the heading of its form.
     * @param name - The name of the asset.
     * @returns The text.
     */
    disposeOf: (name: string) => string,
    /**
     * What the form of a disposal says above its field.
     */
    disposeText: string,
    /**
     * The label of the day an asset was sold or scrapped.
     */
    disposalDate: string,
    /**
     * The action that undoes the disposal of an asset.
     */
    undoDisposal: string,
    /**
     * What the action that undoes the disposal of an asset says to screen readers.
     * @param name - The name of the asset.
     * @returns The text.
     */
    undoDisposalOf: (name: string) => string,
    /**
     * The action that writes an asset down.
     */
    writeDown: string,
    /**
     * What the action that writes an asset down says to screen readers, and the heading of its form.
     * @param name - The name of the asset.
     * @returns The text.
     */
    writeDownOf: (name: string) => string,
    /**
     * What the form of a write-down says above its fields.
     */
    writeDownText: string,
    /**
     * The action that writes an asset up.
     */
    writeUp: string,
    /**
     * What the action that writes an asset up says to screen readers, and the heading of its form.
     * @param name - The name of the asset.
     * @returns The text.
     */
    writeUpOf: (name: string) => string,
    /**
     * What the form of a write-up says above its fields.
     */
    writeUpText: string,
    /**
     * The label of the entry that posted a write-down or a write-up already.
     */
    valueChangeEntry: string,
    /**
     * The hint of that entry.
     */
    valueChangeEntryHint: string,
    /**
     * The label of by how much an asset is written down or up.
     */
    valueChangeAmount: string,
    /**
     * The label of the day of a write-down or a write-up.
     */
    valueChangeDate: string,
    /**
     * The header of the column saying whether it is a write-down or a write-up.
     */
    valueChangeKind: string,
    /**
     * The action that shows the write-downs and write-ups of an asset.
     */
    valueChanges: string,
    /**
     * What that action says to screen readers, and the heading of its dialog.
     * @param name - The name of the asset.
     * @returns The text.
     */
    valueChangesOf: (name: string) => string,
    /**
     * Shown for an asset without write-downs and write-ups.
     */
    noValueChanges: string,
    /**
     * Shown while the write-downs and write-ups of an asset couldn't be loaded.
     */
    valueChangesFailed: string,
    /**
     * What a write-down is called.
     */
    writtenDown: string,
    /**
     * What a write-up is called.
     */
    writtenUp: string,
    /**
     * The state of a write-down or a write-up that wasn't undone, shown to who can't undo it.
     */
    valueChangeStands: string,
    /**
     * The state of a write-down or a write-up that was undone.
     * @param moment - When it was undone.
     * @returns The text.
     */
    valueChangeUndoneOn: (moment: string) => string,
    /**
     * The button that undoes a write-down or a write-up.
     */
    undoValueChange: string,
    /**
     * What that button says to screen readers.
     * @param kind - What it is called, `writtenDown` or `writtenUp`.
     * @param day - The day it is of.
     * @returns The text.
     */
    undoValueChangeOf: (kind: string, day: string) => string,
    /**
     * The header of the column of the schedule of what a month changes the value by beside the depreciation.
     */
    valueChange: string,
    /**
     * The checkbox saying that an asset leaves with the business it belongs to, like a goodwill.
     */
    businessGivenUp: string,
    /**
     * The hint of that checkbox.
     */
    businessGivenUpHint: string,
    /**
     * The action of a recorded expense on an asset account that records the asset it was bought with.
     */
    recordFromExpense: string,
    /**
     * What the action of an expense that records an asset says to screen readers.
     * @param documentNumber - The document number of the expense.
     * @returns The text.
     */
    recordFromExpenseOf: (documentNumber: string) => string,
    /**
     * What the form of an asset recorded from an expense says above its fields.
     */
    recordFromExpenseText: string
};