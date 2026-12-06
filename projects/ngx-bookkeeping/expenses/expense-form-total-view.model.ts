import { InputValidation } from '@service-soft/ui/input';

import { ExpenseFormTotal } from './expense-form-total.model';

/**
 * The amounts of one VAT rate of the expense being typed, as the form shows them.
 */
export type ExpenseFormTotalView = {
    /**
     * The amounts.
     */
    total: ExpenseFormTotal,
    /**
     * What screen readers call the group of its inputs, like 'VAT rate 1'.
     */
    label: string,
    /**
     * What screen readers call the button that removes it.
     */
    removeLabel: string,
    /**
     * Checks that no other amounts have the same rate, as the rule of its rate input.
     */
    validateRate: InputValidation<number | undefined>
};