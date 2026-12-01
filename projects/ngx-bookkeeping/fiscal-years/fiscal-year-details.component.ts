import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, InputSignal, linkedSignal, output, OutputEmitterRef, Signal, signal, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingCommonLabels, BookkeepingConfig, BookkeepingFiscalYearsLabels, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';
import { InputNumberComponent } from '@service-soft/ui/input-number';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { InputTextareaComponent } from '@service-soft/ui/input-textarea';
import { FiscalYearChangeModel, FiscalYearModel } from 'zibri-contract';

// the option of a company founded in the fiscal year, beside the size classes it can have had before.
const FOUNDED: string = 'founded';

/**
 * What a fiscal year holds for its statements beside the books: the average number of employees, the note below the
 * balance sheet and, for the first fiscal year of the books, what the company was before it. Changed while the fiscal
 * year is open, and shown as it was closed with afterwards. Only used by the fiscal years.
 */
@Component({
    selector: 'ngx-fiscal-year-details',
    templateUrl: './fiscal-year-details.component.html',
    imports: [
        ButtonComponent,
        CalloutComponent,
        DataListComponent,
        FormComponent,
        HeadingComponent,
        InputNumberComponent,
        InputSelectComponent,
        InputTextareaComponent
    ],
    host: { class: 'grid gap-3' }
})
export class FiscalYearDetailsComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    /**
     * The fiscal year.
     */
    readonly fiscalYear: InputSignal<FiscalYearModel> = input.required<FiscalYearModel>();

    /**
     * Whether it is the first fiscal year of the books, which says what the company was before it.
     */
    readonly isFirst: InputSignal<boolean> = input.required<boolean>();

    /**
     * The level of its heading.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * Emits the fiscal year once its changes are saved.
     */
    readonly saved: OutputEmitterRef<FiscalYearModel> = output<FiscalYearModel>();

    /**
     * The texts of the fiscal years.
     */
    protected readonly labels: BookkeepingFiscalYearsLabels = this.config.labels.fiscalYears;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;

    /**
     * What the company can have been before the first fiscal year of the books.
     */
    protected readonly beforeOptions: InputOption<string>[] = [
        { label: this.labels.founded, value: FOUNDED },
        ...Object.entries(this.config.sizeClasses).map(([value, label]) => ({ label, value }))
    ];

    // what starts over with another fiscal year: the year changes when it is saved, its id doesn't.
    private readonly fiscalYearId: Signal<string> = computed(() => this.fiscalYear().id);

    /**
     * Whether the fiscal year is open, and can be changed.
     */
    protected readonly isOpen: Signal<boolean> = computed(() => this.fiscalYear().closedAt == undefined);

    /**
     * The average number of employees, as the fiscal year holds it.
     */
    protected readonly averageEmployees: WritableSignal<number | undefined> = linkedSignal(() => {
        return this.fiscalYear().averageEmployees ?? undefined;
    });

    /**
     * The note below the balance sheet, as the fiscal year holds it.
     */
    protected readonly balanceSheetNote: WritableSignal<string> = linkedSignal(() => this.fiscalYear().balanceSheetNote ?? '');

    /**
     * What the company was before the first fiscal year of the books, as the fiscal year holds it.
     */
    protected readonly before: WritableSignal<string | undefined> = linkedSignal(() => this.getBefore(this.fiscalYear()));

    /**
     * Whether the changes are being sent.
     */
    protected readonly saving: WritableSignal<boolean> = signal(false);

    /**
     * What the view says once the changes are saved, or an empty string. It starts over with another fiscal year.
     */
    protected readonly savedLabel: WritableSignal<string> = linkedSignal({ source: this.fiscalYearId, computation: () => '' });

    /**
     * Why the api refused the changes, or undefined while it refused none. It starts over with another fiscal year.
     */
    protected readonly error: WritableSignal<string | undefined> = linkedSignal<string, string | undefined>({
        source: this.fiscalYearId,
        computation: () => undefined
    });

    /**
     * What a closed fiscal year holds, as it was closed with.
     */
    protected readonly items: Signal<DataListItem[]> = computed(() => {
        const fiscalYear: FiscalYearModel = this.fiscalYear();
        const before: string | undefined = this.getBefore(fiscalYear);
        return [
            { label: this.labels.averageEmployees, value: fiscalYear.averageEmployees ?? undefined },
            { label: this.labels.balanceSheetNote, value: fiscalYear.balanceSheetNote ?? undefined },
            { label: this.labels.before, value: this.beforeOptions.find(option => option.value === before)?.label ?? before }
        ].filter(item => item.value != undefined);
    });

    /**
     * Saves the changes.
     */
    protected async save(): Promise<void> {
        this.saving.set(true);
        this.savedLabel.set('');
        this.error.set(undefined);
        try {
            const saved: FiscalYearModel = await this.bookkeepingService.updateFiscalYear(this.fiscalYear().id, this.resolveChange());
            this.savedLabel.set(this.labels.saved);
            this.saved.emit(saved);
        }
        catch (error) {
            // a refusal of the api is the answer to the changes, anything else a mistake for the error handler.
            if (!(error instanceof HttpErrorResponse)) {
                throw error;
            }
            this.error.set(ErrorResponseUtilities.findMessage(error) ?? this.commonLabels.requestFailed);
        }
        finally {
            this.saving.set(false);
        }
    }

    /* eslint-disable unicorn/no-null -- the api takes null for a value the fiscal year no longer has */
    private resolveChange(): FiscalYearChangeModel {
        const note: string = this.balanceSheetNote().trim();
        const change: FiscalYearChangeModel = { averageEmployees: this.averageEmployees() ?? null, balanceSheetNote: note || null };
        if (!this.isFirst()) {
            return change;
        }
        const before: string | undefined = this.before();
        if (before == undefined) {
            return { ...change, founded: null, previousSizeClass: null };
        }
        return before === FOUNDED
            ? { ...change, founded: true, previousSizeClass: null }
            : { ...change, founded: false, previousSizeClass: before };
    }
    /* eslint-enable unicorn/no-null */

    private getBefore(fiscalYear: FiscalYearModel): string | undefined {
        return fiscalYear.founded === true ? FOUNDED : fiscalYear.previousSizeClass ?? undefined;
    }
}
