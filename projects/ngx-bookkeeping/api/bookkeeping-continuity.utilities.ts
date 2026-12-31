import { inject } from '@angular/core';
import { InputOption } from '@service-soft/ui/input';
import { ExpenseDataModel } from 'zibri-contract';

import { BookkeepingCommonLabels } from './bookkeeping-common-labels.model';
import { BOOKKEEPING_CONFIG } from './bookkeeping-config.provider';
import { BookkeepingContinuity } from './bookkeeping-continuity.type';

/**
 * Whether what an expense bills was supplied all the time or finished at the end, which a form asks as a select, as neither
 * is a default.
 */
export abstract class BookkeepingContinuityUtilities {
    /**
     * Resolves both as the options of a select, in the injection context of the form.
     * @returns The options.
     */
    static resolveOptions(): InputOption<string>[] {
        const { continuous, finished }: BookkeepingCommonLabels = inject(BOOKKEEPING_CONFIG).labels.common;
        const values: Record<BookkeepingContinuity, string> = { CONTINUOUS: continuous, FINISHED: finished };
        return Object.entries(values).map(([value, label]) => ({ value, label }));
    }

    /**
     * Resolves what the api answers as the form takes it.
     * @param expense - The expense of the api.
     * @returns How it was supplied, undefined while it isn't said.
     */
    static findContinuity({ isContinuous }: Pick<ExpenseDataModel, 'isContinuous'>): BookkeepingContinuity | undefined {
        if (isContinuous == undefined) {
            return undefined;
        }
        return isContinuous ? 'CONTINUOUS' : 'FINISHED';
    }

    /**
     * Resolves what the form says as the api takes it.
     * @param continuity - How it was supplied.
     * @returns It for the api, nothing while it isn't said, which leaves what the api knows.
     */
    static toModel(continuity: BookkeepingContinuity | undefined): Pick<ExpenseDataModel, 'isContinuous'> {
        return continuity == undefined ? {} : { isContinuous: continuity === 'CONTINUOUS' };
    }
}