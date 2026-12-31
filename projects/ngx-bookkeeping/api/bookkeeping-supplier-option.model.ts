import { ExpenseSupplierModel } from 'zibri-contract';

/**
 * A supplier of the app, as the form of an expense offers it to choose.
 */
export type BookkeepingSupplierOption = {
    /**
     * The id of the supplier, which the books keep with its expenses.
     */
    id: string,
    /**
     * What it is called, like its name and city.
     */
    label: string,
    /**
     * Its name, address and VAT ID, which an expense keeps a copy of.
     */
    supplier: ExpenseSupplierModel
};