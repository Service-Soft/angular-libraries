import { afterNextRender, booleanAttribute, Component, computed, effect, ElementRef, inject, Injector, input, InputSignal, InputSignalWithTransform, linkedSignal, resource, ResourceRef, Signal, signal, Type, untracked, viewChild, WritableSignal } from '@angular/core';
import { BookkeepingAnnualStatementLabels, BookkeepingDayUtilities, BookkeepingObligationsLabels, BookkeepingViewDirective } from '@service-soft/ngx-bookkeeping/api';
import { ObligationComponent } from '@service-soft/ngx-bookkeeping/obligation';
import { DetailsComponent, SummaryComponent } from '@service-soft/ui/details';
import { DialogOptions, DialogService } from '@service-soft/ui/dialog';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { ListComponent, ListItemComponent } from '@service-soft/ui/list';
import { LoadingDirective } from '@service-soft/ui/loading';
import { PaginationComponent } from '@service-soft/ui/pagination';
import { BookkeepingFiscalYearObligationsModel, BookkeepingObligationModel, FiscalYearModel } from 'zibri-contract';

import { PeriodObligationView } from './period-obligation-view.model';

// how many of those that are done a page has
const PAGE_SIZE: number = 10;

/**
 * What the conformances of the books ask of a part of a fiscal year, like the return of the VAT of a month, of every
 * fiscal year: `<ngx-period-obligations conformance="ustg" heading="VAT returns" canManage />`.
 *
 * It shows what can be done now, the earliest deadline first, says what comes next, and folds what is done below. Each is
 * marked as done where the api grants the user `fulfill` on it, with the amount filed where it has one. One that asks for
 * values of the fiscal year opens the dialog that changes it with `canManage`. The api answers them with `obligationsRoute`
 * of its bookkeeping controller, from zibri 3.5 on. It shows nothing while the books are asked for nothing of the kind. With
 * the texts `obligations` of provideBookkeepingConfig.
 */
@Component({
    selector: 'ngx-period-obligations',
    templateUrl: './period-obligations.component.html',
    imports: [
        DetailsComponent,
        HeadingComponent,
        ListComponent,
        ListItemComponent,
        LoadingDirective,
        ObligationComponent,
        PaginationComponent,
        SummaryComponent
    ],
    host: { class: 'block' }
})
export class PeriodObligationsComponent extends BookkeepingViewDirective {
    private readonly dialogService: DialogService = inject(DialogService);

    private readonly injector: Injector = inject(Injector);

    private readonly status: Signal<ElementRef<HTMLElement>> = viewChild.required<ElementRef<HTMLElement>>('status');

    /**
     * The name of the conformance whose obligations show, like `ustg`, those of every one by default.
     */
    readonly conformance: InputSignal<string | undefined> = input<string>();

    /**
     * Its heading, the title of the texts `obligations` by default.
     */
    readonly heading: InputSignal<string> = input(this.config.labels.obligations.title);

    /**
     * The level of its heading, the headingLevel of provideBookkeepingConfig by default.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input<HeadingLevel>(this.config.headingLevel);

    /**
     * Whether the user may change the fiscal years, like with `bookkeeping.manage`, to enter the values one asks for. The
     * canManageFiscalYears of provideBookkeepingConfig by default.
     */
    readonly canManage: InputSignalWithTransform<boolean, unknown> = input(this.config.canManageFiscalYears, {
        transform: booleanAttribute
    });

    /**
     * The texts of what is due during the year.
     */
    protected readonly labels: BookkeepingObligationsLabels = this.config.labels.obligations;

    /**
     * How many of those that are done a page has.
     */
    protected readonly pageSize: number = PAGE_SIZE;

    /**
     * Whether those that are done show.
     */
    protected readonly doneOpen: WritableSignal<boolean> = signal(false);

    private readonly statementLabels: BookkeepingAnnualStatementLabels = this.config.labels.annualStatement;

    private readonly today: Date = BookkeepingDayUtilities.resolveToday();

    private readonly obligations: ResourceRef<BookkeepingFiscalYearObligationsModel[] | undefined> = resource({
        loader: async () => await this.bookkeepingService.findObligations()
    });

    /**
     * Whether they load first. While they load again, those there are stay, with what the user typed.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.obligations.status() === 'loading' || this.settings.status() === 'loading');

    /**
     * Whether they or the books couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => {
        return [this.obligations, this.settings, this.fiscalYears].some(loaded => loaded.error() != undefined);
    });

    /**
     * That one was marked as done or as not done again.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    // one of the whole fiscal year names no first day, as it can be done once the year is closed
    private readonly views: Signal<PeriodObligationView[]> = computed(() => {
        const conformance: string | undefined = this.conformance();
        const years: BookkeepingFiscalYearObligationsModel[] = this.obligations.hasValue() ? this.obligations.value() : [];
        return years.flatMap(({ fiscalYearId, obligations }) => obligations
            .filter(obligation => obligation.fulfillableFrom != undefined && (conformance == undefined || obligation.conformance === conformance))
            .map(obligation => ({
                key: `${fiscalYearId} ${obligation.conformance} ${obligation.name}`,
                fiscalYearId,
                fiscalYear: this.getFiscalYears().find(({ id }) => id === fiscalYearId),
                obligation
            })))
            .sort((a, b) => a.obligation.dueOn.localeCompare(b.obligation.dueOn));
    });

    /**
     * Whether there are any, without which it shows nothing.
     */
    protected readonly hasAny: Signal<boolean> = computed(() => this.views().length > 0);

    /**
     * What can be done now, the earliest deadline first.
     */
    protected readonly due: Signal<PeriodObligationView[]> = computed(() => {
        return this.views().filter(({ obligation }) => obligation.fulfilledAt == undefined && this.isStarted(obligation));
    });

    /**
     * What comes next: the first one that can't be done yet, or undefined for none.
     */
    protected readonly next: Signal<string | undefined> = computed(() => {
        const next: BookkeepingObligationModel | undefined = this.views()
            .map(({ obligation }) => obligation)
            .find(obligation => obligation.fulfilledAt == undefined && !this.isStarted(obligation));
        return next?.fulfillableFrom == undefined
            ? undefined
            : this.labels.next(
                next.title ?? next.description,
                this.formatDay(new Date(next.fulfillableFrom)),
                this.formatDay(new Date(next.dueOn))
            );
    });

    /**
     * What is done, the latest first.
     */
    protected readonly done: Signal<PeriodObligationView[]> = computed(() => {
        return this.views().filter(({ obligation }) => obligation.fulfilledAt != undefined).reverse();
    });

    /**
     * The page of those that are done, the last one once the page it was on is empty.
     */
    protected readonly page: WritableSignal<number> = linkedSignal<number, number>({
        source: () => Math.max(1, Math.ceil(this.done().length / PAGE_SIZE)),
        computation: (lastPage, previous) => Math.min(previous?.value ?? 1, lastPage)
    });

    /**
     * Those that are done on the page.
     */
    protected readonly donePage: Signal<PeriodObligationView[]> = computed(() => {
        return this.done().slice((this.page() - 1) * PAGE_SIZE, this.page() * PAGE_SIZE);
    });

    constructor() {
        super();
        let handled: unknown = this.bookkeepingService.lastPosting();
        effect(() => {
            const posting: unknown = this.bookkeepingService.lastPosting();
            if (posting !== handled) {
                handled = posting;
                // reloaded rather than a param of the resource, which would drop them while it loads
                untracked(() => this.obligations.reload());
            }
        });
    }

    /**
     * Says that one was marked, and loads all of them again: a return that is filed decides what later ones ask for.
     * @param obligation - The obligation as the api answered marking it.
     */
    protected take(obligation: BookkeepingObligationModel): void {
        const label: string = obligation.fulfilledAt == undefined ? this.statementLabels.revoked : this.statementLabels.fulfilled;
        this.announcement.set(`${obligation.title ?? obligation.description}: ${label}`);
        this.obligations.reload();
        // the button that had the focus goes away with its obligation
        afterNextRender(() => this.status().nativeElement.focus(), { injector: this.injector });
    }

    /**
     * Opens the dialog that changes the fiscal year, whose code loads only then, and loads the obligations again once it
     * closed.
     * @param fiscalYear - The open fiscal year that misses values.
     */
    protected async enterValues(fiscalYear: FiscalYearModel | undefined): Promise<void> {
        if (fiscalYear == undefined) {
            return;
        }
        const dialog: Type<unknown> = (await import('@service-soft/ngx-bookkeeping/fiscal-years')).FiscalYearEditDialogComponent;
        const options: DialogOptions = { size: 'lg', injector: this.injector };
        await this.dialogService.open(dialog, { fiscalYear, isFollowed: this.getFiscalYears().at(-1)?.id !== fiscalYear.id }, options).closed;
        this.fiscalYears.reload();
        this.obligations.reload();
    }

    private isStarted({ fulfillableFrom }: BookkeepingObligationModel): boolean {
        return fulfillableFrom != undefined && new Date(fulfillableFrom) <= this.today;
    }
}