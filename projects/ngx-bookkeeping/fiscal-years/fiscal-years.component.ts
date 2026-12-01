import { HttpErrorResponse } from '@angular/common/http';
import { afterNextRender,
    booleanAttribute,
    Component,
    computed,
    ElementRef,
    inject,
    Injector,
    input,
    InputSignalWithTransform,
    resource,
    ResourceRef,
    Signal,
    signal,
    viewChild,
    WritableSignal } from '@angular/core';
import { BookkeepingDayUtilities, BookkeepingFiscalYearsLabels, BookkeepingFiscalYearUtilities, BookkeepingViewDirective } from '@service-soft/ngx-bookkeeping/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputDateComponent } from '@service-soft/ui/input-date';
import { LoadingDirective } from '@service-soft/ui/loading';
import { LocalTableColumn, LocalTableComponent } from '@service-soft/ui/local-table';
import { BookkeepingAccountModel, FiscalYearClosingResultModel, FiscalYearModel, FiscalYearReopeningResultModel, NewFiscalYearModel } from 'zibri-contract';

import { FiscalYearClosingComponent } from './fiscal-year-closing.component';
import { FiscalYearDetailsComponent } from './fiscal-year-details.component';
import { FiscalYearExportComponent } from './fiscal-year-export.component';
import { FiscalYearRowView } from './fiscal-year-row-view.model';

// the sections of a fiscal year are headed one level below it, and a heading of level 6 has no level below.
const SECTION_LEVELS: Record<HeadingLevel, HeadingLevel> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 6 };

/**
 * The fiscal years of the books of provideBookkeepingConfig: `<ngx-fiscal-years />`. A table lists them, and adds
 * one: the first from the day the books start on, every later one from the day after the last. The fiscal year opened
 * from the table, the one of today at first, shows what its statements need beside the books, which the user changes
 * while it is open, its closing with the entries proposed before, and its export for a tax audit.
 *
 * With `canReopen`, like with `bookkeeping.reopen-fiscal-year`, a closed fiscal year is reopened to correct its books,
 * with a reason, in a dialog. Whether its E-Bilanz is filed, which it then is reopened only to correct, the dialog
 * asks the FiscalYearFilingResolver provided, like `provideFiscalYearFilingResolver(EBilanzService)`. Its default
 * comes from the config.
 */
@Component({
    selector: 'ngx-fiscal-years',
    templateUrl: './fiscal-years.component.html',
    imports: [
        ButtonComponent,
        CalloutComponent,
        FiscalYearClosingComponent,
        FiscalYearDetailsComponent,
        FiscalYearExportComponent,
        FormComponent,
        HeadingComponent,
        InputDateComponent,
        LoadingDirective,
        LocalTableComponent
    ],
    host: { class: 'block' }
})
export class FiscalYearsComponent extends BookkeepingViewDirective {
    private readonly injector: Injector = inject(Injector);

    private readonly fiscalYearHeading: Signal<ElementRef<HTMLElement> | undefined> = viewChild('fiscalYearHeading', { read: ElementRef });

    /**
     * Whether the user may reopen a closed fiscal year, like with `bookkeeping.reopen-fiscal-year`.
     */
    readonly canReopen: InputSignalWithTransform<boolean, unknown> = input(this.config.canReopen, { transform: booleanAttribute });

    /**
     * The texts of the fiscal years.
     */
    protected readonly labels: BookkeepingFiscalYearsLabels = this.config.labels.fiscalYears;

    /**
     * The level of the headings of the sections of the view.
     */
    protected readonly headingLevel: HeadingLevel = this.config.headingLevel;

    /**
     * The level of the headings of the sections of a fiscal year, one below.
     */
    protected readonly sectionLevel: HeadingLevel = SECTION_LEVELS[this.config.headingLevel];

    private readonly accounts: ResourceRef<BookkeepingAccountModel[] | undefined> = resource({
        loader: async () => await this.bookkeepingService.resolveAccounts()
    });

    /**
     * The accounts of the books, which the closing books on.
     */
    protected readonly accountList: Signal<BookkeepingAccountModel[]> = computed(() => {
        return this.accounts.hasValue() ? this.accounts.value() ?? [] : [];
    });

    /**
     * Whether the books are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => {
        return this.fiscalYears.isLoading() || this.settings.isLoading() || this.accounts.isLoading();
    });

    /**
     * Whether the books couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => {
        return [this.fiscalYears, this.settings, this.accounts].some(loaded => loaded.error() != undefined);
    });

    /**
     * The columns of the table.
     */
    protected readonly columns: LocalTableColumn<FiscalYearRowView>[] = [
        { key: 'label', label: this.commonLabels.fiscalYear, value: row => row.label },
        { key: 'start', label: this.labels.start, value: row => row.start },
        { key: 'end', label: this.labels.end, value: row => row.end },
        { key: 'status', label: this.labels.status, value: row => row.status }
    ];

    /**
     * The fiscal years as the table shows them, the latest first.
     */
    protected readonly rows: Signal<FiscalYearRowView[]> = computed(() => [...this.getFiscalYears()].reverse().map(fiscalYear => ({
        id: fiscalYear.id,
        label: this.resolveLabel(fiscalYear),
        start: this.formatDay(fiscalYear.start),
        end: this.formatDay(fiscalYear.end),
        status: fiscalYear.closedAt == undefined ? this.labels.open : this.labels.closedOn(this.formatDay(fiscalYear.closedAt))
    })));

    /**
     * The heading of the fiscal year that shows.
     */
    protected readonly fiscalYearTitle: Signal<string> = computed(() => {
        const fiscalYear: FiscalYearModel | undefined = this.fiscalYear();
        return fiscalYear == undefined ? '' : this.labels.fiscalYear(this.resolveLabel(fiscalYear));
    });

    /**
     * Whether the fiscal year that shows is the first of the books.
     */
    protected readonly isFirst: Signal<boolean> = computed(() => this.getFiscalYears()[0]?.id === this.fiscalYearId());

    private readonly lastFiscalYear: Signal<FiscalYearModel | undefined> = computed(() => this.getFiscalYears().at(-1));

    /**
     * What adding says about the first day of a fiscal year after the last, or undefined for the first of the books,
     * which the user gives.
     */
    protected readonly nextStart: Signal<string | undefined> = computed(() => {
        const last: FiscalYearModel | undefined = this.lastFiscalYear();
        return last == undefined ? undefined : this.labels.nextStart(this.formatDay(BookkeepingDayUtilities.resolveNextDay(last.end)));
    });

    /**
     * The hint below the last day of the fiscal year to add. One after another names the day the api ends it on when
     * the input stays empty.
     */
    protected readonly endHint: Signal<string> = computed(() => {
        const last: FiscalYearModel | undefined = this.lastFiscalYear();
        if (last == undefined) {
            return this.labels.firstEndHint;
        }
        const nextYearEnd: Date = BookkeepingDayUtilities.resolveYearEnd(BookkeepingDayUtilities.resolveNextDay(last.end));
        return this.labels.nextEndHint(this.formatDay(nextYearEnd));
    });

    /**
     * The first day of the fiscal year to add, the first of the books.
     */
    protected readonly newStart: WritableSignal<Date | undefined> = signal(undefined);

    /**
     * The last day of the fiscal year to add, undefined for the default of the api.
     */
    protected readonly newEnd: WritableSignal<Date | undefined> = signal(undefined);

    /**
     * Whether a fiscal year is being added.
     */
    protected readonly adding: WritableSignal<boolean> = signal(false);

    /**
     * What the view last said about adding, or an empty string.
     */
    protected readonly addedLabel: WritableSignal<string> = signal('');

    /**
     * Why the api refused to add the fiscal year, or undefined while it refused none.
     */
    protected readonly addError: WritableSignal<string | undefined> = signal(undefined);

    /**
     * What identifies a row of the table, its fiscal year.
     * @param row - The row.
     * @returns The id of its fiscal year.
     */
    protected readonly getRowKey: (row: FiscalYearRowView) => string = row => row.id;

    /**
     * Shows a fiscal year of the table, and moves the focus to its heading, where its sections start.
     * @param row - The fiscal year.
     */
    protected open(row: FiscalYearRowView): void {
        this.fiscalYearId.set(row.id);
        afterNextRender(() => this.fiscalYearHeading()?.nativeElement.focus(), { injector: this.injector });
    }

    /**
     * Adds a fiscal year: the first from the day the user gives, every later one from the day after the last, and
     * shows it.
     */
    protected async add(): Promise<void> {
        const start: Date | undefined = this.newStart();
        const end: Date | undefined = this.newEnd();
        const isFirst: boolean = this.lastFiscalYear() == undefined;
        const fiscalYear: NewFiscalYearModel = {
            ...isFirst && start != undefined ? { start: BookkeepingDayUtilities.resolveDay(start) } : {},
            ...end == undefined ? {} : { end: BookkeepingDayUtilities.resolveDay(end) }
        };
        this.adding.set(true);
        this.addedLabel.set('');
        this.addError.set(undefined);
        try {
            const created: FiscalYearModel = await this.bookkeepingService.createFiscalYear(fiscalYear);
            this.fiscalYears.update(fiscalYears => [...fiscalYears ?? [], created]);
            this.fiscalYearId.set(created.id);
            this.newStart.set(undefined);
            this.newEnd.set(undefined);
            this.addedLabel.set(this.labels.added(this.resolveLabel(created)));
        }
        catch (error) {
            // a refusal of the api is the answer, like for a first day that doesn't follow the last fiscal year.
            if (!(error instanceof HttpErrorResponse)) {
                throw error;
            }
            this.addError.set(ErrorResponseUtilities.findMessage(error) ?? this.commonLabels.requestFailed);
        }
        finally {
            this.adding.set(false);
        }
    }

    /**
     * Takes a fiscal year whose details were saved into the table.
     * @param saved - The fiscal year, as the api answered saving it.
     */
    protected replace(saved: FiscalYearModel): void {
        this.fiscalYears.update(fiscalYears => (fiscalYears ?? []).map(fiscalYear => fiscalYear.id === saved.id ? saved : fiscalYear));
    }

    /**
     * Takes a closed fiscal year, and the next one it opened, into the table.
     * @param result - What closing answered.
     */
    protected takeClosing(result: FiscalYearClosingResultModel): void {
        this.fiscalYears.update(fiscalYears => {
            const others: FiscalYearModel[] = (fiscalYears ?? [])
                .filter(fiscalYear => fiscalYear.id !== result.fiscalYear.id && fiscalYear.id !== result.nextFiscalYear.id);
            return [...others, result.fiscalYear, result.nextFiscalYear].sort((a, b) => a.start.getTime() - b.start.getTime());
        });
    }

    /**
     * Takes a reopened fiscal year, and the next one whose opening balances were reversed, into the table.
     * @param result - What reopening answered.
     */
    protected takeReopening(result: FiscalYearReopeningResultModel): void {
        const changed: FiscalYearModel[] = result.nextFiscalYear == undefined
            ? [result.fiscalYear]
            : [result.fiscalYear, result.nextFiscalYear];
        this.fiscalYears.update(fiscalYears => (fiscalYears ?? [])
            .map(fiscalYear => changed.find(candidate => candidate.id === fiscalYear.id) ?? fiscalYear));
    }

    private resolveLabel(fiscalYear: FiscalYearModel): string {
        return BookkeepingFiscalYearUtilities.resolveLabel(fiscalYear, this.config.dateFormat, this.locale);
    }
}