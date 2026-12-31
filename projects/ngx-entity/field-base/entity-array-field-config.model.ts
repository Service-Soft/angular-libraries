/**
 * The texts of the tables of arrays of dates, date ranges and objects and of the fields of several lines of an array of
 * strings in entity forms, and of the error of a duplicate in any array.
 */
export type EntityArrayFieldConfig = {
    /**
     * The button that adds an item.
     */
    addLabel: string,
    /**
     * The buttons that edit an object, read together with its first value.
     */
    editLabel: string,
    /**
     * The buttons that remove an item, read together with its text.
     */
    removeLabel: string,
    /**
     * The header of the column of the dates, and the label of the input of a new one.
     */
    dateLabel: string,
    /**
     * The header of the column of the starts of date ranges, and the label of the input of a new one.
     */
    startLabel: string,
    /**
     * The header of the column of the ends of date ranges, and the label of the input of a new one.
     */
    endLabel: string,
    /**
     * The heading of the dialog that adds an object, from the label of the array.
     */
    addTitle: (displayName: string) => string,
    /**
     * The heading of the dialog that edits an object, from the label of the array.
     */
    editTitle: (displayName: string) => string,
    /**
     * The button of the dialog that takes the object.
     */
    saveLabel: string,
    /**
     * The button of the dialog that leaves it without taking it.
     */
    cancelLabel: string,
    /**
     * The text of true in the table of objects.
     */
    yesLabel: string,
    /**
     * The text of false in the table of objects.
     */
    noLabel: string,
    /**
     * The error of an item that is in an array already, which doesn't allow duplicates.
     */
    duplicateError: string,
    /**
     * The error of an array with fewer items than its minItems.
     */
    minItemsError: (minItems: number) => string,
    /**
     * The error of an array with more items than its maxItems.
     */
    maxItemsError: (maxItems: number) => string,
    /**
     * The label of the field of several lines of an item, from the label of the array and its position, starting at 1.
     */
    itemLabel: (displayName: string, position: number) => string,
    /**
     * The handle that drags an item into another place and opens the menu that moves it, from the label of the item.
     */
    moveLabel: (item: string) => string,
    /**
     * How the handle moves an item by the keyboard, which screen readers read with it.
     */
    moveHint: string,
    /**
     * The item of the menu of the handle that moves an item up by one.
     */
    moveUpLabel: string,
    /**
     * The item of the menu of the handle that moves an item down by one.
     */
    moveDownLabel: string,
    /**
     * What the fields of several lines of a read-only array of strings show without an item, like its table does.
     */
    emptyLabel: string,
    /**
     * The header of the column of the shapes of an array of oneOf items, and the label of the select of the shape in
     * its dialog, while the items have no shapeDisplayName.
     */
    shapeLabel: string,
    /**
     * The header of the column of the values of an array of oneOf items.
     */
    valueLabel: string
};