import { Component, inject, LOCALE_ID } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAmountUtilities, BookkeepingConfig, BookkeepingDayUtilities, BookkeepingInputTaxObjectsLabels } from '@service-soft/ngx-bookkeeping/api';
import { DIALOG_DATA } from '@service-soft/ui/dialog';
import { ScrollRegionDirective } from '@service-soft/ui/scroll-region';

import { InputTaxObjectCorrectionRowView } from './input-tax-object-correction-row-view.model';
import { InputTaxObjectCorrectionsDialogData } from './input-tax-object-corrections-dialog-data.model';

/**
 * What is corrected of the input tax of something: each part of it with the return that states it, and whether the books
 * hold it already. Only used by the list of the input tax to correct.
 */
@Component({
    selector: 'ngx-input-tax-object-corrections-dialog',
    templateUrl: './input-tax-object-corrections-dialog.component.html',
    imports: [ScrollRegionDirective]
})
export class InputTaxObjectCorrectionsDialogComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly data: InputTaxObjectCorrectionsDialogData = inject<InputTaxObjectCorrectionsDialogData>(DIALOG_DATA);

    /**
     * The texts of the list.
     */
    protected readonly labels: BookkeepingInputTaxObjectsLabels = this.config.labels.inputTaxObjects;

    /**
     * What the table is called, with the name of what is corrected.
     */
    protected readonly label: string = this.labels.correctionsOf(this.data.name);

    /**
     * What is corrected, formatted.
     */
    protected readonly rows: InputTaxObjectCorrectionRowView[] = this.data.corrections.map(({ year, owedOn, tax, isPosted }) => ({
        year: String(year),
        owedOn: BookkeepingDayUtilities.format(owedOn, this.config.dateFormat, this.locale),
        tax: BookkeepingAmountUtilities.format(tax, this.data.format),
        status: isPosted ? this.labels.posted : this.labels.toCome
    }));
}
