import { booleanAttribute, Component, computed, ErrorHandler, inject, Injector, input, InputSignal, InputSignalWithTransform, linkedSignal, LOCALE_ID, output, OutputEmitterRef, Signal, signal, Type, WritableSignal } from '@angular/core';
import { AnnualStatementObligationAction,
    BOOKKEEPING_CONFIG,
    BookkeepingAmountUtilities,
    BookkeepingAnnualStatementLabels,
    BookkeepingAssessmentLabels,
    BookkeepingConfig,
    BookkeepingDayUtilities,
    BookkeepingFileUtilities,
    BookkeepingFillInLabels,
    BookkeepingObligationsLabels,
    BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { BadgeColor, BadgeComponent } from '@service-soft/ui/badge';
import { ButtonComponent } from '@service-soft/ui/button';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { DialogOptions, DialogService } from '@service-soft/ui/dialog';
import { InputDateComponent } from '@service-soft/ui/input-date';
import { InputNumberComponent } from '@service-soft/ui/input-number';
import { BookkeepingObligationAction, BookkeepingObligationExporterModel, BookkeepingObligationModel } from 'zibri-contract';

import { ObligationExporterView } from './obligation-exporter-view.model';
import { ObligationFillInDialogData } from './obligation-fill-in-dialog-data.model';
import { ObligationStatusView } from './obligation-status-view.model';

/**
 * Something a fiscal year asks for, like filing its E-Bilanz or the return of the VAT of a month: what it asks, its
 * deadline, what it asks to pay and whether it is done. One with an action has its button, which the view around it opens
 * the dialog of the action for; once done, only with a doneLabel. Else, one the api records as done by hand is, where it
 * grants the user `fulfill`, marked as done on a day, today by default, with the amount filed where it has one, and as not
 * done again. Used by `ngx-annual-statement` and `ngx-period-obligations`.
 */
@Component({
    selector: 'ngx-obligation',
    templateUrl: './obligation.component.html',
    imports: [BadgeComponent, ButtonComponent, DataListComponent, InputDateComponent, InputNumberComponent],
    host: { class: 'grid gap-2' }
})
export class ObligationComponent {
    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly dialogService: DialogService = inject(DialogService);

    private readonly injector: Injector = inject(Injector);

    /**
     * The id of the fiscal year that asks for it.
     */
    readonly fiscalYearId: InputSignal<string> = input.required<string>();

    /**
     * The obligation.
     */
    readonly obligation: InputSignal<BookkeepingObligationModel> = input.required<BookkeepingObligationModel>();

    /**
     * How amounts are written, in the currency of the books. Without it, what it asks to pay doesn't show.
     */
    readonly format: InputSignal<Intl.NumberFormat | undefined> = input<Intl.NumberFormat>();

    /**
     * Whether it is one an open fiscal year will have once closed, which nothing marks as done yet.
     */
    readonly expected: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * Whether the user may enter the values of the fiscal year it asks for, which its button then does.
     */
    readonly canEnterValues: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    private readonly today: Date = BookkeepingDayUtilities.resolveToday();

    // whether its first day has come, for one of a part of a fiscal year. The others can be done once the year is closed
    private readonly isStarted: Signal<boolean> = computed(() => {
        const { fulfillableFrom } = this.obligation();
        return !this.expected() && (fulfillableFrom == undefined || new Date(fulfillableFrom) <= this.today);
    });

    /**
     * What it is called, for the accessible names of its buttons.
     */
    protected readonly name: Signal<string> = computed(() => this.obligation().title ?? this.obligation().description);

    /**
     * Whether it shows a button to enter the values it asks for.
     */
    protected readonly asksForValues: Signal<boolean> = computed(() => {
        return this.isStarted() && this.canEnterValues() && this.obligation().needsFiscalYearValues === true;
    });

    /**
     * Whether the user may mark it as done and as not done again: one recorded by hand whose first day has come, which
     * the api grants them `fulfill` on.
     */
    protected readonly canFulfill: Signal<boolean> = computed(() => this.isStarted()
        && this.obligation().manual === true
        && this.obligation().grantedActions.includes(BookkeepingObligationAction.FULFILL));

    /**
     * Whether the user may open the guide to filling in its forms by hand: one with `fillIn` whose first day has come,
     * which the api answers behind `fulfill` as well.
     */
    protected readonly canFillIn: Signal<boolean> = computed(() => this.isStarted()
        && this.obligation().fillIn === true
        && this.obligation().grantedActions.includes(BookkeepingObligationAction.FULFILL));

    /**
     * Whether the guide to filling in its forms loads, which its button shows with a spinner.
     */
    protected readonly fillInLoading: WritableSignal<boolean> = signal(false);

    /**
     * The formats it can be downloaded in, to file it with another program, each with its button: while it is open and
     * its first day has come, where the api grants `fulfill`, which it answers a file behind as well.
     */
    protected readonly exporters: Signal<ObligationExporterView[]> = computed(() => {
        const { exporters, grantedActions } = this.obligation();
        return this.isStarted() && !this.isDone() && grantedActions.includes(BookkeepingObligationAction.FULFILL)
            ? exporters?.map(exporter => ({
                exporter,
                label: this.obligationLabels.exportAs(exporter.name.toLocaleUpperCase(this.locale), exporter.fileExtension)
            })) ?? []
            : [];
    });

    /**
     * The name of the format whose file loads, which its button shows with a spinner, undefined for none.
     */
    protected readonly exporting: WritableSignal<string | undefined> = signal(undefined);

    /**
     * Emits when the user pressed the button that enters the values it asks for.
     */
    readonly valuesChosen: OutputEmitterRef<void> = output();

    /**
     * The texts of the guide to filling in its forms.
     */
    protected readonly fillInLabels: BookkeepingFillInLabels = this.config.labels.fillIn;

    /**
     * Whether the user may record a notice of the tax office for it: one of a closed fiscal year with the form of a
     * notice, `assessment`, which the api grants them `assess` on.
     */
    protected readonly canAssess: Signal<boolean> = computed(() => !this.expected()
        && this.obligation().assessment != undefined
        && this.obligation().grantedActions.includes(BookkeepingObligationAction.ASSESS));

    /**
     * Emits when the user pressed the button that records a notice, whose dialog the view around it opens.
     */
    readonly assessChosen: OutputEmitterRef<void> = output();

    /**
     * The texts of the dialog of a notice.
     */
    protected readonly assessmentLabels: BookkeepingAssessmentLabels = this.config.labels.assessment;

    /**
     * What it is fulfilled by in a dialog, in place of marking it, undefined for none.
     */
    readonly action: InputSignal<AnnualStatementObligationAction | undefined> = input<AnnualStatementObligationAction>();

    /**
     * Whether it has actions of its conformance on the api, which the app registered no action for, so nothing here
     * fulfills it.
     */
    readonly actionMissing: InputSignal<boolean> = input(false);

    /**
     * Emits the obligation as the api answered marking it.
     */
    readonly changed: OutputEmitterRef<BookkeepingObligationModel> = output<BookkeepingObligationModel>();

    /**
     * Emits when the user pressed the button of its action, whose dialog the view around it opens.
     */
    readonly actionChosen: OutputEmitterRef<void> = output();

    /**
     * The texts of the annual statement.
     */
    protected readonly labels: BookkeepingAnnualStatementLabels = this.config.labels.annualStatement;

    /**
     * The texts of what is due during the year.
     */
    protected readonly obligationLabels: BookkeepingObligationsLabels = this.config.labels.obligations;

    /**
     * Whether it is done.
     */
    protected readonly isDone: Signal<boolean> = computed(() => this.obligation().fulfilledAt != undefined);

    /**
     * Its badge: whether it is done, else whether its deadline has passed.
     */
    protected readonly status: Signal<ObligationStatusView> = computed(() => {
        if (this.isDone()) {
            return { label: this.labels.done, color: 'success' };
        }
        return this.isStarted() && new Date(this.obligation().dueOn) < this.today
            ? { label: this.obligationLabels.overdue, color: 'error' }
            : { label: this.labels.open, color: 'neutral' };
    });

    /**
     * Whether it is marked as done here: one still open that no action or value of the fiscal year fulfills.
     */
    protected readonly isToMark: Signal<boolean> = computed(() => this.action() === undefined
        && !this.asksForValues()
        && this.canFulfill()
        && !this.isDone());

    /**
     * The button of its action: while it is open, and once it is done, undefined for none.
     */
    protected readonly actionLabel: Signal<string | undefined> = computed(() => {
        const action: AnnualStatementObligationAction | undefined = this.action();
        return this.isDone() ? action?.doneLabel : action?.label;
    });

    /**
     * Its deadline, the first day it can be done on until that has come, what it asks to pay, and the day it was done on.
     */
    protected readonly items: Signal<DataListItem[]> = computed(() => {
        const { dueOn, fulfillableFrom, fulfilledAt, amount } = this.obligation();
        const format: Intl.NumberFormat | undefined = this.format();
        const isNegative: boolean = amount?.startsWith('-') === true;
        return [
            { label: this.labels.dueOn, value: this.formatDay(dueOn) },
            ...fulfillableFrom == undefined || this.isStarted() || fulfilledAt != undefined
                ? []
                : [{ label: this.obligationLabels.fulfillableFrom, value: this.formatDay(fulfillableFrom) }],
            ...amount == undefined || format == undefined
                ? []
                : [{
                    label: isNegative ? this.obligationLabels.toGetBack : this.obligationLabels.toPay,
                    value: BookkeepingAmountUtilities.format(isNegative ? amount.slice(1) : amount, format)
                }],
            ...fulfilledAt == undefined ? [] : [{ label: this.labels.fulfilledOn, value: this.formatDay(fulfilledAt) }]
        ];
    });

    /**
     * The day to mark it as done on, today at first, in the time zone of the browser, as the date input holds it.
     */
    protected readonly day: WritableSignal<Date | undefined>
        = signal(BookkeepingDayUtilities.resolveLocalDate(BookkeepingDayUtilities.resolveToday()));

    /**
     * Whether it is done with an amount, what was filed to pay.
     */
    protected readonly hasAmount: Signal<boolean> = computed(() => this.obligation().amount !== undefined);

    /**
     * The amount filed, at first what the books come to, or undefined where they can't tell.
     */
    protected readonly amount: WritableSignal<number | undefined> = linkedSignal(() => {
        const { amount } = this.obligation();
        return amount == undefined ? undefined : Number(amount);
    });

    /**
     * Whether everything is entered to mark it as done.
     */
    protected readonly isComplete: Signal<boolean> = computed(() => {
        return this.day() != undefined && (!this.hasAmount() || this.amount() != undefined);
    });

    /**
     * What it says about an amount that isn't what the books come to, else an empty string.
     */
    protected readonly difference: Signal<string> = computed(() => {
        const { amount } = this.obligation();
        const format: Intl.NumberFormat | undefined = this.format();
        const entered: number | undefined = this.amount();
        return amount == undefined || format == undefined || entered == undefined || entered === Number(amount)
            ? ''
            : this.obligationLabels.amountDiffers(BookkeepingAmountUtilities.format(amount, format));
    });

    /**
     * Whether a request is under way.
     */
    protected readonly sending: WritableSignal<boolean> = signal(false);

    /**
     * What it last said about marking it, or an empty string.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    /**
     * Marks it as done on the day of the input, with the amount filed.
     */
    protected async fulfill(): Promise<void> {
        const day: Date | undefined = this.day();
        const amount: number | undefined = this.hasAmount() ? this.amount() : undefined;
        if (day == undefined || !this.isComplete()) {
            return;
        }
        const { conformance, name } = this.obligation();
        await this.send(
            async () => await this.bookkeepingService.fulfillObligation(this.fiscalYearId(), conformance, name, {
                fulfilledAt: BookkeepingDayUtilities.resolveDay(day),
                ...amount == undefined ? {} : { amount: amount.toFixed(2) }
            }),
            this.labels.fulfilled
        );
    }

    /**
     * Marks it as not done again.
     */
    protected async revoke(): Promise<void> {
        const { conformance, name } = this.obligation();
        await this.send(
            async () => await this.bookkeepingService.revokeObligationFulfillment(this.fiscalYearId(), conformance, name),
            this.labels.revoked
        );
    }

    /**
     * Loads the guide to filling in its forms by hand, and its code, then opens it, headed by what it fills in, like
     * 'Körperschaftsteuererklärung 2025'. A guide that couldn't be loaded goes to the ErrorHandler.
     */
    protected async openFillIn(): Promise<void> {
        const { conformance, name } = this.obligation();
        this.fillInLoading.set(true);
        let dialog: Type<unknown>;
        let data: ObligationFillInDialogData;
        try {
            // loaded before the dialog opens, which is then headed by the title of the guide from the start
            const [loaded, guide] = await Promise.all([
                (async () => (await import('./obligation-fill-in-dialog.component')).ObligationFillInDialogComponent)(),
                this.bookkeepingService.resolveObligationFillIn(this.fiscalYearId(), conformance, name)
            ]);
            dialog = loaded;
            data = { guide };
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits the click.
            this.errorHandler.handleError(error);
            return;
        }
        finally {
            this.fillInLoading.set(false);
        }
        // wide enough for the line, the label and the value of a field to sit side by side
        const options: DialogOptions = { size: 'lg', heading: data.guide.title, closeButton: true, injector: this.injector };
        await this.dialogService.open(dialog, data, options).closed;
    }

    /**
     * Downloads it in one of its formats. A file that couldn't be loaded goes to the ErrorHandler.
     * @param exporter - The format.
     */
    protected async export(exporter: BookkeepingObligationExporterModel): Promise<void> {
        const { conformance, name } = this.obligation();
        this.exporting.set(exporter.name);
        try {
            BookkeepingFileUtilities.save(
                await this.bookkeepingService.resolveObligationExport(this.fiscalYearId(), conformance, name, exporter)
            );
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits the click.
            this.errorHandler.handleError(error);
        }
        finally {
            this.exporting.set(undefined);
        }
    }

    private async send(request: () => Promise<BookkeepingObligationModel>, announcement: string): Promise<void> {
        this.sending.set(true);
        this.announcement.set('');
        try {
            this.changed.emit(await request());
            this.announcement.set(announcement);
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits the click.
            this.errorHandler.handleError(error);
        }
        finally {
            this.sending.set(false);
        }
    }

    // the api answers the days of an obligation as strings, each at midnight UTC.
    private formatDay(day: string): string {
        return BookkeepingDayUtilities.format(new Date(day), this.config.dateFormat, this.locale);
    }
}