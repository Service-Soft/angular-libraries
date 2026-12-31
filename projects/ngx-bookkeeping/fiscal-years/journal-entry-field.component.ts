import { Component, computed, effect, ErrorHandler, inject, LOCALE_ID, resource, ResourceRef, Signal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingConfig, JournalEntryOptionUtilities } from '@service-soft/ngx-bookkeeping/api';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { JournalEntryQueryModel } from 'zibri-contract';

import { ConformanceFormUtilities } from './conformance-form.utilities';
import { FiscalYearEditService } from './fiscal-year-edit.service';
import { FiscalYearFormService } from './fiscal-year-form.service';

/**
 * The field of the id of a journal entry, the component the api names with `ZIBRI_BOOKKEEPING_JOURNAL_ENTRY_FIELD`: a
 * select of every entry of the fiscal year the dialog changes, searched by typing, each by its number, its posting day and
 * its text. With `everyFiscalYear` in its data it offers the entries of every fiscal year, the latest first. Outside of the
 * dialogs of the fiscal years it offers none. The dialog that adds a fiscal year leaves a field of the entries of that year
 * out, as a new year has none.
 */
@Component({
    selector: 'ngx-bookkeeping-journal-entry-field',
    templateUrl: './journal-entry-field.component.html',
    imports: [InputSelectComponent],
    host: { class: 'contents' }
})
export class JournalEntryFieldComponent<T extends object> extends BaseEntityFieldDirective<T, string> {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly editService: FiscalYearEditService | null = inject(FiscalYearEditService, { optional: true });

    private readonly formService: FiscalYearFormService | null = inject(FiscalYearFormService, { optional: true });

    // what limits the entries, undefined until the dialog has its fiscal year.
    private readonly entryQuery: Signal<Pick<JournalEntryQueryModel, 'fiscalYearId'> | undefined> = computed(() => {
        const { metadata } = this.property();
        const fiscalYearId: string | undefined = this.editService?.fiscalYear()?.id;
        if (metadata.type === 'custom' && ConformanceFormUtilities.resolveOffersEveryFiscalYear(metadata.data)) {
            return {};
        }
        return fiscalYearId == undefined ? undefined : { fiscalYearId };
    });

    // the entries, loaded again when the dialog sets another fiscal year.
    private readonly entries: ResourceRef<InputOption<string>[] | undefined> = resource({
        params: () => this.entryQuery(),
        loader: async ({ params }) => JournalEntryOptionUtilities.resolveOptions(
            await this.formService?.resolveEntries(params.fiscalYearId) ?? [],
            this.config,
            this.locale
        )
    });

    /**
     * The entries to choose from, none while they load or when they couldn't be loaded, which goes to the ErrorHandler.
     */
    protected readonly options: Signal<InputOption<string>[]> = computed(() => this.entries.hasValue() ? this.entries.value() : []);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    constructor() {
        super();
        effect(() => {
            const error: Error | undefined = this.entries.error();
            if (error != undefined) {
                this.errorHandler.handleError(error);
            }
        });
    }
}
