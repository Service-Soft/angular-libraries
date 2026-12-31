import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, ErrorHandler, inject, linkedSignal, LOCALE_ID, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { faCopy } from '@fortawesome/free-solid-svg-icons/faCopy';
import { BOOKKEEPING_CONFIG,
    BookkeepingAmountUtilities,
    BookkeepingCommonLabels,
    BookkeepingConfig,
    BookkeepingDayUtilities,
    BookkeepingService,
    BookkeepingVatLabels } from '@service-soft/ngx-bookkeeping/api';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { DIALOG_DATA, DialogRef } from '@service-soft/ui/dialog';
import { FormComponent } from '@service-soft/ui/form';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { LoadingDirective } from '@service-soft/ui/loading';
import { ScrollRegionDirective } from '@service-soft/ui/scroll-region';
import { BookkeepingSettingsModel, BookkeepingVatMethodModel, VatMethodOfferModel, VatMethodPaymentModel, VatMethodPreviewModel, VatQuestionKind } from 'zibri-contract';

import { VatMethodChoice } from './vat-method-choice.model';
import { VatMethodDialogData } from './vat-method-dialog-data.model';
import { VatMethodMonthView } from './vat-method-month-view.model';
import { VatMethodOfferUtilities } from './vat-method-offer.utilities';
import { VatMethodPaymentView } from './vat-method-payment-view.model';

/**
 * Chooses the VAT method of the books, or changes it: one of the changes the api offers, with why the company needs to or
 * may make it and what to write to the tax office, or another method and day. It shows what that does before it is saved:
 * the VAT of each month, how many entries it says something about and corrects, how many questions are left to answer, and
 * which invoices state their VAT wrongly then. It asks how the VAT was owed before, and which payments of the first day came
 * in first, only for books the api says need it. It closes with the settings once the method is saved. Only used by the VAT
 * method.
 */
@Component({
    selector: 'ngx-vat-method-dialog',
    templateUrl: './vat-method-dialog.component.html',
    imports: [
        ButtonComponent,
        CalloutComponent,
        DataListComponent,
        EntityFormComponent,
        FormComponent,
        IconComponent,
        InputSelectComponent,
        LoadingDirective,
        ScrollRegionDirective
    ]
})
export class VatMethodDialogComponent {
    /**
     * The icon of the button that copies what to write to the tax office.
     */
    protected readonly copyIcon: IconDefinition = faCopy;

    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly document: Document = inject(DOCUMENT);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly data: VatMethodDialogData = inject<VatMethodDialogData>(DIALOG_DATA);

    private readonly format: Intl.NumberFormat = BookkeepingAmountUtilities.resolveFormat(this.data.settings.currency, this.locale);

    private readonly startDays: Date[] = this.resolveStartDays(this.data);

    /**
     * The dialog, to close it with the settings saved.
     */
    protected readonly dialogRef: DialogRef<BookkeepingSettingsModel> = inject<DialogRef<BookkeepingSettingsModel>>(DialogRef);

    /**
     * The texts of the VAT.
     */
    protected readonly labels: BookkeepingVatLabels = this.config.labels.vat;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;

    /**
     * The class of the form.
     */
    protected readonly choiceClass: typeof VatMethodChoice = VatMethodChoice;

    /**
     * Whether the method is being saved.
     */
    protected readonly saving: WritableSignal<boolean> = signal(false);

    // what the user chose, at first a change the law asks for, and the method there is, which another change starts from.
    private readonly choice: WritableSignal<Partial<VatMethodChoice>> = signal(this.resolveChoice(this.data));

    /**
     * The change of the api the user chose, undefined while they chose none and for one they describe themselves.
     */
    protected readonly offer: Signal<VatMethodOfferModel | undefined> = computed(() => {
        return VatMethodOfferUtilities.findByKey(this.data.offers, this.choice().offer);
    });

    /**
     * Until when that change binds the company, undefined where it doesn't.
     */
    protected readonly boundUntil: Signal<string | undefined> = computed(() => {
        const day: Date | null | undefined = this.offer()?.boundUntil;
        return day == undefined
            ? undefined
            : this.labels.boundUntil(BookkeepingDayUtilities.format(day, this.config.dateFormat, this.locale));
    });

    /**
     * What it last said about copying, or an empty string.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    /**
     * What it says when the browser refused to copy, undefined while it didn't.
     */
    protected readonly copyError: WritableSignal<string | undefined> = signal(undefined);

    // the method as the form says it, once that is enough, the same object while it is the same.
    private readonly formMethod: Signal<BookkeepingVatMethodModel | undefined> = computed(() => {
        const offer: VatMethodOfferModel | undefined = this.offer();
        if (offer != undefined) {
            const { method, validFrom, before, problem }: VatMethodOfferModel = offer;
            return problem == undefined ? { method, validFrom, ...before == undefined ? {} : { before } } : undefined;
        }
        const { method, validFrom, before, offer: key }: Partial<VatMethodChoice> = this.choice();
        if (method == undefined || validFrom == undefined || (this.data.offers.length > 0 && key == undefined)) {
            return undefined;
        }
        return { method, validFrom: new Date(validFrom), ...before == undefined ? {} : { before } };
    }, { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) });

    // whether each payment of the first day came in before the one that made the company charge VAT, by its id. It is of the
    // method it was said for, so it is asked again for another one.
    private readonly paymentOrder: WritableSignal<Record<string, boolean | undefined>> = linkedSignal<
        BookkeepingVatMethodModel | undefined,
        Record<string, boolean | undefined>
    >({ source: () => this.formMethod(), computation: () => ({}) });

    // which of them came in before, once the user said it for each. Set rather than computed, as the payments are known from
    // the preview, which is loaded with it.
    private readonly untaxedPaymentIds: WritableSignal<string[] | undefined> = linkedSignal<
        BookkeepingVatMethodModel | undefined,
        string[] | undefined
    >({ source: () => this.formMethod(), computation: () => undefined });

    // the method as the api takes it.
    private readonly method: Signal<BookkeepingVatMethodModel | undefined> = computed(() => {
        const method: BookkeepingVatMethodModel | undefined = this.formMethod();
        const untaxedPaymentIds: string[] | undefined = this.untaxedPaymentIds();
        return method == undefined || untaxedPaymentIds == undefined ? method : { ...method, untaxedPaymentIds };
    });

    /**
     * What the method would do.
     */
    protected readonly preview: ResourceRef<VatMethodPreviewModel | undefined> = resource({
        params: () => this.method(),
        loader: async ({ params }) => await this.bookkeepingService.resolveVatMethodPreview(params)
    });

    /**
     * What the method would do, undefined while it loads and when it couldn't be loaded.
     */
    protected readonly previewValue: Signal<VatMethodPreviewModel | undefined> = computed(() => {
        return this.preview.hasValue() ? this.preview.value() : undefined;
    });

    // the payments nothing says the order of. They stay while the preview loads again with what the user said, and when the
    // api refuses that, so that they can correct it.
    private readonly unorderedPayments: Signal<VatMethodPaymentModel[]> = linkedSignal<
        [BookkeepingVatMethodModel | undefined, VatMethodPreviewModel | undefined],
        VatMethodPaymentModel[]
    >({
        source: () => [this.formMethod(), this.previewValue()],
        computation: ([method, preview], previous) => {
            return preview?.unorderedPayments ?? (previous?.source[0] === method ? previous?.value : undefined) ?? [];
        }
    });

    /**
     * The payments nothing says the order of, with what the user said about each.
     */
    protected readonly paymentViews: Signal<VatMethodPaymentView[]> = computed(() => {
        return this.unorderedPayments().map(({ id, text, amount }) => ({
            id,
            label: `${text} (${BookkeepingAmountUtilities.format(amount, this.format)})`,
            isBefore: this.paymentOrder()[id]
        }));
    });

    /**
     * What the user can say about each of them.
     */
    protected readonly paymentOptions: InputOption<boolean>[] = [
        { label: this.labels.paymentBefore, value: true },
        { label: this.labels.paymentSince, value: false }
    ];

    // whether the api said that the method needs to say what applied before. An answer to a method that says it doesn't
    // tell, so it stays until another method or day is chosen, which drops what was said, see change.
    private readonly needsBefore: Signal<boolean> = linkedSignal<VatMethodPreviewModel | undefined, boolean>({
        source: () => this.previewValue(),
        computation: (preview, previous) => preview == undefined || this.choice().before != undefined
            ? previous?.value ?? false
            : preview.needsBefore
    });

    private readonly asksBefore: Signal<boolean> = computed(() => this.needsBefore() || this.choice().before != undefined);

    /**
     * The values of the form, with the changes the api offers, the days the method can start on and whether it asks how the
     * VAT was owed before.
     */
    protected readonly formValue: Signal<Partial<VatMethodChoice>> = computed(() => ({
        ...this.choice(),
        offers: this.data.offers,
        startDays: this.startDays,
        asksBefore: this.asksBefore()
    }));

    /**
     * Whether the form doesn't say enough yet to show what the method does.
     */
    protected readonly isIncomplete: Signal<boolean> = computed(() => {
        return this.method() == undefined
            // a change of the api says it by itself
            || (this.offer() == undefined && this.asksBefore() && this.choice().before == undefined)
            || (this.unorderedPayments().length > 0 && this.untaxedPaymentIds() == undefined);
    });

    /**
     * Why the api would refuse the method, or that what it does couldn't be loaded.
     */
    protected readonly previewError: Signal<string | undefined> = computed(() => {
        const error: unknown = this.preview.error();
        if (error == undefined) {
            return undefined;
        }
        return (error instanceof HttpErrorResponse ? ErrorResponseUtilities.findMessage(error) : undefined) ?? this.labels.previewFailed;
    });

    /**
     * The VAT of each month by the method.
     */
    protected readonly months: Signal<VatMethodMonthView[]> = computed(() => (this.previewValue()?.months ?? []).map(month => {
        return this.toView(
            BookkeepingDayUtilities.format(month.month, { year: 'numeric', month: 'short' }, this.locale),
            month.outputTax,
            month.inputTax
        );
    }));

    /**
     * The sums of the months, undefined for a single month and for none.
     */
    protected readonly total: Signal<VatMethodMonthView | undefined> = computed(() => {
        const { months } = this.previewValue() ?? { months: [] };
        return months.length < 2
            ? undefined
            : this.toView(this.commonLabels.total, this.sum(months.map(m => m.outputTax)), this.sum(months.map(m => m.inputTax)));
    });

    /**
     * How many entries the method says something about and corrects, how many questions it leaves, and how many invoices
     * state their VAT wrongly by it, where there are any.
     */
    protected readonly counts: Signal<DataListItem[]> = computed(() => {
        const preview: VatMethodPreviewModel | undefined = this.previewValue();
        if (preview == undefined) {
            return [];
        }
        const invoices: number = preview.questions.filter(({ kind }) => kind === VatQuestionKind.INVOICE_VAT).length;
        const misstated: [string, number][] = [
            [this.labels.invoicesToCorrect, invoices],
            [this.labels.draftsToChange, preview.draftIds.length],
            [this.labels.recurringInvoicesToChange, preview.recurringInvoiceIds.length]
        ];
        return [
            { label: this.labels.recordedEntries, value: String(preview.recordedEntries) },
            { label: this.labels.correctingEntries, value: String(preview.correctingEntries) },
            { label: this.labels.openQuestions, value: String(preview.questions.length) },
            ...misstated.filter(([, count]) => count > 0).map(([label, count]) => ({ label, value: String(count) }))
        ];
    });

    /**
     * Whether drafts or recurring invoices can't be issued as they are by the method.
     */
    protected readonly hasMisstatedDrafts: Signal<boolean> = computed(() => {
        const { draftIds, recurringInvoiceIds } = this.previewValue() ?? { draftIds: [], recurringInvoiceIds: [] };
        return draftIds.length + recurringInvoiceIds.length > 0;
    });

    /**
     * Takes what the user chose. How the VAT was owed before is of the method and the day it was said for, so it is asked
     * again for another one.
     * @param value - The values of the form.
     */
    protected change(value: Partial<VatMethodChoice>): void {
        const { method, validFrom }: Partial<VatMethodChoice> = this.choice();
        const isSame: boolean = value.method === method && value.validFrom === validFrom;
        this.choice.set({
            offer: value.offer,
            method: value.method,
            validFrom: value.validFrom,
            before: isSame ? value.before : undefined
        });
        this.announcement.set('');
        this.copyError.set(undefined);
    }

    /**
     * Takes whether a payment came in before the one that made the company charge VAT. The api is asked once it is said for
     * each of them, as it refuses what can't be right by their amounts.
     * @param id - The id of the payment.
     * @param isBefore - Whether it did.
     */
    protected order(id: string, isBefore: boolean | undefined): void {
        const order: Record<string, boolean | undefined> = { ...this.paymentOrder(), [id]: isBefore };
        const ids: string[] = this.unorderedPayments().map(payment => payment.id);
        this.paymentOrder.set(order);
        this.untaxedPaymentIds.set(ids.every(one => order[one] != undefined) ? ids.filter(one => order[one] === true) : undefined);
    }

    /**
     * Copies what to write to the tax office, and says so.
     * @param letter - The text.
     */
    protected async copyLetter(letter: string): Promise<void> {
        this.announcement.set('');
        this.copyError.set(undefined);
        // undefined without a secure context, like on plain http, where the user copies the text themselves
        const clipboard: Clipboard | undefined = this.document.defaultView?.navigator.clipboard;
        if (clipboard != undefined && await clipboard.writeText(letter).then(() => true, () => false)) {
            this.announcement.set(this.labels.letterCopied);
            return;
        }
        this.copyError.set(this.labels.copyLetterFailed);
    }

    /**
     * Saves the method, and closes the dialog with the settings. A refusal of the api goes to the ErrorHandler.
     */
    protected async save(): Promise<void> {
        const method: BookkeepingVatMethodModel | undefined = this.method();
        if (method == undefined || this.isIncomplete()) {
            return;
        }
        this.saving.set(true);
        try {
            this.dialogRef.close(await this.bookkeepingService.updateVatMethod(method));
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits the submit.
            this.errorHandler.handleError(error);
        }
        finally {
            this.saving.set(false);
        }
    }

    private resolveChoice({ settings, offers }: VatMethodDialogData): Partial<VatMethodChoice> {
        const due: VatMethodOfferModel | undefined = offers.find(({ isDue }) => isDue);
        const method: BookkeepingVatMethodModel | undefined = settings.vatMethods?.at(-1);
        return {
            ...due == undefined ? {} : { offer: VatMethodOfferUtilities.getKey(due) },
            ...method == undefined
                ? {}
                : {
                    method: method.method,
                    validFrom: BookkeepingDayUtilities.getQueryValue(method.validFrom),
                    before: method.before ?? undefined
                }
        };
    }

    // the first day of the books, the first one of every later month of their fiscal years, and those inside a month a
    // method starts on or is offered from, like the one a company exceeded a limit on.
    private resolveStartDays({ settings, fiscalYears, offers }: VatMethodDialogData): Date[] {
        const start: Date | undefined = fiscalYears[0]?.start;
        const end: Date | undefined = fiscalYears.at(-1)?.end;
        if (start == undefined || end == undefined) {
            return [];
        }
        const days: Date[] = [start, ...[...settings.vatMethods ?? [], ...offers].map(({ validFrom }) => validFrom)];
        for (let month: number = start.getUTCMonth() + 1; ; month++) {
            const day: Date = new Date(Date.UTC(start.getUTCFullYear(), month, 1));
            if (day > end) {
                break;
            }
            days.push(day);
        }
        return [...new Set(days.map(day => day.getTime()))].sort((a, b) => a - b).map(time => new Date(time));
    }

    private toView(month: string, outputTax: string, inputTax: string): VatMethodMonthView {
        const fractionDigits: number = BookkeepingAmountUtilities.resolveFractionDigits(this.format);
        const [output, input]: number[] = [outputTax, inputTax]
            .map(amount => BookkeepingAmountUtilities.resolveMinorUnits(Number(amount), fractionDigits));
        const payable: string = BookkeepingAmountUtilities.resolveDecimal((output ?? 0) - (input ?? 0), fractionDigits);
        return {
            month,
            outputTax: BookkeepingAmountUtilities.format(outputTax, this.format),
            inputTax: BookkeepingAmountUtilities.format(inputTax, this.format),
            payable: BookkeepingAmountUtilities.format(payable, this.format)
        };
    }

    private sum(amounts: string[]): string {
        return BookkeepingAmountUtilities.resolveSum(amounts, BookkeepingAmountUtilities.resolveFractionDigits(this.format));
    }
}