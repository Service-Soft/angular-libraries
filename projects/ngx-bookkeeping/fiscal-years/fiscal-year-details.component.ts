import { Component, computed, effect, ErrorHandler, inject, input, InputSignal, LOCALE_ID, resource, ResourceRef, Signal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAccountUtilities, BookkeepingConfig, BookkeepingFiscalYearsLabels, BookkeepingService, JournalEntryOptionUtilities } from '@service-soft/ngx-bookkeeping/api';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';
import { BookkeepingConformanceFormModel, FiscalYearModel } from 'zibri-contract';

import { ConformanceFormUtilities } from './conformance-form.utilities';

/**
 * What a fiscal year holds for its statements beside the books, read-only, like in the annual statement: the note below
 * the balance sheet, and what the conformances applying ask for, named by their `forms`, like the average number of
 * employees of a corporation, and nothing while it holds none of them. A value that is a journal entry shows what the
 * entry is called, for which it loads the entries of the year once a form has one, and so does an account. The dialog that changes an open
 * fiscal year changes them.
 */
@Component({
    selector: 'ngx-fiscal-year-details',
    templateUrl: './fiscal-year-details.component.html',
    imports: [DataListComponent, HeadingComponent],
    // hidden while it shows nothing, so the gap around it doesn't stay
    host: { class: 'grid gap-3 empty:hidden' }
})
export class FiscalYearDetailsComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    /**
     * The fiscal year.
     */
    readonly fiscalYear: InputSignal<FiscalYearModel> = input.required<FiscalYearModel>();

    /**
     * The level of its heading.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * The forms of what the conformances applying ask for, `conformanceForms` of `resolveFiscalYearRequirements`, which
     * name the values. Without, the values show by their keys.
     */
    readonly forms: InputSignal<BookkeepingConformanceFormModel[]> = input<BookkeepingConformanceFormModel[]>([]);

    /**
     * The texts of the fiscal years.
     */
    protected readonly labels: BookkeepingFiscalYearsLabels = this.config.labels.fiscalYears;

    // what each entry a value names is called, by its id. An entry can be of another fiscal year, so each is loaded by itself.
    private readonly entryLabels: ResourceRef<ReadonlyMap<string, string> | undefined> = resource({
        params: () => {
            const ids: string[] = ConformanceFormUtilities.resolveEntryIds(this.forms(), this.fiscalYear().conformanceValues);
            return ids.length ? ids : undefined;
        },
        loader: async ({ params }) => {
            const options: InputOption<string>[] = JournalEntryOptionUtilities.resolveOptions(
                await Promise.all(params.map(async id => await this.bookkeepingService.resolveEntry(id))),
                this.config,
                this.locale
            );
            return new Map(options.map(option => [option.value, option.label]));
        }
    });

    // what each account is called, by its id, loaded only while a value is an account, also a closed one.
    private readonly accountLabels: ResourceRef<ReadonlyMap<string, string> | undefined> = resource({
        params: () => ConformanceFormUtilities.resolveShowsAccount(this.forms()) ? true : undefined,
        loader: async () => new Map((await this.bookkeepingService.resolveAccounts())
            .map(account => [account.id, BookkeepingAccountUtilities.getLabel(account)]))
    });

    /**
     * What the fiscal year holds, an entry or an account by its id while what it is called loads or couldn't be loaded, which goes to
     * the ErrorHandler.
     */
    protected readonly items: Signal<DataListItem[]> = computed(() => {
        const fiscalYear: FiscalYearModel = this.fiscalYear();
        const namedLabels: ReadonlyMap<string, string> = new Map([
            ...this.entryLabels.hasValue() ? this.entryLabels.value() : [],
            ...this.accountLabels.hasValue() ? this.accountLabels.value() : []
        ]);
        return [
            ...ConformanceFormUtilities.resolveValueItems(this.forms(), fiscalYear.conformanceValues, namedLabels),
            ...fiscalYear.balanceSheetNote == undefined ? [] : [{ label: this.labels.balanceSheetNote, value: fiscalYear.balanceSheetNote }]
        ];
    });

    constructor() {
        for (const labels of [this.entryLabels, this.accountLabels]) {
            effect(() => {
                const error: Error | undefined = labels.error();
                if (error != undefined) {
                    this.errorHandler.handleError(error);
                }
            });
        }
    }
}