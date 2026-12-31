import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, ErrorHandler, inject, linkedSignal, LOCALE_ID, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG,
    BookkeepingAmountUtilities,
    BookkeepingCommonLabels,
    BookkeepingConfig,
    BookkeepingService,
    BookkeepingVatInvoiceCorrectionLabels } from '@service-soft/ngx-bookkeeping/api';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { DIALOG_DATA, DialogRef } from '@service-soft/ui/dialog';
import { FormComponent } from '@service-soft/ui/form';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { LoadingDirective } from '@service-soft/ui/loading';
import { InvoiceModel, VatInvoiceCorrectionPreviewInputModel, VatInvoiceCorrectionPreviewModel, VatModel, VatSaleKindModel, VatStatementProblem } from 'zibri-contract';

import { VatInvoiceCorrectionDialogData } from './vat-invoice-correction-dialog-data.model';
import { VatInvoiceCorrectionItemView } from './vat-invoice-correction-item-view.model';
import { VatInvoiceCorrection } from './vat-invoice-correction.model';

// the categories of EN 16931 an invoice states a reason for.
const CATEGORIES_WITH_REASON: ReadonlySet<string> = new Set(['E', 'AE', 'K', 'G', 'O']);

/**
 * Issues an invoice in place of one that states its VAT wrongly: with the VAT of each item, what the customer pays by it and
 * its texts, all filled in by the api, and its totals before it is issued. It closes with the new invoice. Only used by the
 * open questions.
 */
@Component({
    selector: 'ngx-vat-invoice-correction-dialog',
    templateUrl: './vat-invoice-correction-dialog.component.html',
    imports: [
        ButtonComponent,
        CalloutComponent,
        DataListComponent,
        EntityFormComponent,
        FormComponent,
        InputSelectComponent,
        InputStringComponent,
        LoadingDirective
    ]
})
export class VatInvoiceCorrectionDialogComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly data: VatInvoiceCorrectionDialogData = inject<VatInvoiceCorrectionDialogData>(DIALOG_DATA);

    private readonly format: Intl.NumberFormat = BookkeepingAmountUtilities.resolveFormat(this.data.currency, this.locale);

    private readonly quantityFormat: Intl.NumberFormat = new Intl.NumberFormat(this.locale, { maximumFractionDigits: 6 });

    private readonly rateFormat: Intl.NumberFormat = new Intl.NumberFormat(this.locale, { style: 'percent', maximumFractionDigits: 2 });

    /**
     * The dialog, to close it with the new invoice.
     */
    protected readonly dialogRef: DialogRef<InvoiceModel> = inject<DialogRef<InvoiceModel>>(DialogRef);

    /**
     * The texts of the correction.
     */
    protected readonly labels: BookkeepingVatInvoiceCorrectionLabels = this.config.labels.vatInvoiceCorrection;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;

    /**
     * Why the invoice is corrected.
     */
    protected readonly message: string = this.data.message;

    /**
     * The class of the form.
     */
    protected readonly correctionClass: typeof VatInvoiceCorrection = VatInvoiceCorrection;

    /**
     * Whether the new invoice is being issued.
     */
    protected readonly saving: WritableSignal<boolean> = signal(false);

    // the VAT of each item once the user changed one, and before that the one the api proposes.
    private readonly chosenVats: WritableSignal<VatModel[] | undefined> = signal(undefined);

    // the texts stay out of it until the user changes them, as they follow the VAT until then. What the customer pays without
    // the VAT depends on what was agreed, which nothing says.
    private readonly correction: WritableSignal<Partial<VatInvoiceCorrection>> = signal(
        this.data.problem === VatStatementProblem.VAT_STATED ? {} : { total: 'KEPT' }
    );

    // what the api is asked, undefined while an item lacks its reason. The totals don't depend on what the reason says, so
    // typing one asks nothing again.
    private readonly input: Signal<VatInvoiceCorrectionPreviewInputModel | undefined> = computed(() => {
        const vats: VatModel[] | undefined = this.chosenVats();
        const isTotalKept: boolean = this.correction().total !== 'CHANGED';
        if (vats == undefined) {
            return { isTotalKept };
        }
        return vats.some(vat => this.isReasonMissing(vat)) ? undefined : { vats, isTotalKept };
    }, { equal: (a, b) => this.isSameInput(a, b) });

    /**
     * What the new invoice states.
     */
    protected readonly preview: ResourceRef<VatInvoiceCorrectionPreviewModel | undefined> = resource({
        params: () => this.input(),
        loader: async ({ params }) => await this.bookkeepingService.resolveVatInvoiceCorrectionPreview(this.data.invoiceId, params)
    });

    // the last one, so that the form stays while the next one loads and while the api refuses one.
    private readonly lastPreview: Signal<VatInvoiceCorrectionPreviewModel | undefined> = linkedSignal<
        VatInvoiceCorrectionPreviewModel | undefined,
        VatInvoiceCorrectionPreviewModel | undefined
    >({
        source: () => this.preview.hasValue() ? this.preview.value() : undefined,
        computation: (preview, previous) => preview ?? previous?.value
    });

    private readonly vats: Signal<VatModel[]> = computed(() => {
        return this.chosenVats() ?? this.lastPreview()?.items.map(({ vat }) => vat) ?? [];
    });

    /**
     * The VAT an item may state.
     */
    protected readonly options: Signal<InputOption<string>[]> = computed(() => (this.lastPreview()?.vatOptions ?? []).map(vat => {
        const description: string | undefined = this.describeVat(vat);
        return { label: this.formatVat(vat), ...description == undefined ? {} : { description }, value: this.getKey(vat) };
    }));

    /**
     * The items of the new invoice.
     */
    protected readonly items: Signal<VatInvoiceCorrectionItemView[]> = computed(() => {
        const vats: VatModel[] = this.vats();
        return (this.lastPreview()?.items ?? []).map((item, index) => {
            const vat: VatModel = vats[index] ?? item.vat;
            const quantity: string = `${this.quantityFormat.format(item.amount)} ${item.amountUnit.displayName}`;
            return {
                name: item.name,
                description: this.labels.quantityAt(quantity, BookkeepingAmountUtilities.format(String(item.price), this.format)),
                vat: this.getKey(vat),
                vatLabel: this.formatVat(vat),
                reason: this.needsReason(vat) ? vat.exemptionReason ?? '' : undefined
            };
        });
    });

    /**
     * The items with their VAT for an invoice that may state no other.
     */
    protected readonly fixedItems: Signal<DataListItem[]> = computed(() => this.items().map(({ name, vatLabel }) => ({
        label: name,
        value: vatLabel
    })));

    /**
     * The values of the form, with the texts of the api until the user changes them. Undefined before the first ones.
     */
    protected readonly formValue: Signal<Partial<VatInvoiceCorrection> | undefined> = computed(() => {
        const preview: VatInvoiceCorrectionPreviewModel | undefined = this.lastPreview();
        const { total, textBeforeItems, textAfterItems }: Partial<VatInvoiceCorrection> = this.correction();
        return preview == undefined
            ? undefined
            : {
                problem: this.data.problem,
                ...total == undefined ? {} : { total },
                textBeforeItems: textBeforeItems ?? preview.textBeforeItems,
                textAfterItems: textAfterItems ?? preview.textAfterItems
            };
    });

    /**
     * Whether the form doesn't say enough for the totals yet.
     */
    protected readonly isIncomplete: Signal<boolean> = computed(() => this.input() == undefined || this.correction().total == undefined);

    /**
     * Why the api refuses the correction, or that what it does couldn't be loaded.
     */
    protected readonly previewError: Signal<string | undefined> = computed(() => {
        const error: unknown = this.preview.error();
        if (error == undefined) {
            return undefined;
        }
        return (error instanceof HttpErrorResponse ? ErrorResponseUtilities.findMessage(error) : undefined) ?? this.labels.previewFailed;
    });

    /**
     * The totals before and after, and what is paid of the new one already.
     */
    protected readonly totals: Signal<DataListItem[]> = computed(() => {
        const preview: VatInvoiceCorrectionPreviewModel | undefined = this.lastPreview();
        if (preview == undefined) {
            return [];
        }
        const { previousTotal, total, tax, paid }: VatInvoiceCorrectionPreviewModel = preview;
        const open: string = BookkeepingAmountUtilities.resolveSum(
            [total, `-${paid}`],
            BookkeepingAmountUtilities.resolveFractionDigits(this.format)
        );
        return [
            { label: this.labels.previousTotal, value: this.formatAmount(previousTotal) },
            { label: this.labels.newTotal, value: this.formatAmount(total) },
            { label: this.labels.tax, value: this.formatAmount(tax) },
            ...BookkeepingAmountUtilities.isZero(paid)
                ? []
                : [
                    { label: this.labels.paid, value: this.formatAmount(paid) },
                    {
                        label: BookkeepingAmountUtilities.isNegative(open) ? this.labels.overpaid : this.labels.open,
                        value: this.formatAmount(BookkeepingAmountUtilities.getAbsolute(open))
                    }
                ]
        ];
    });

    /**
     * Whether the new invoice can be issued: once its totals show what it states.
     */
    protected readonly canIssue: Signal<boolean> = computed(() => !this.preview.isLoading() && this.previewError() == undefined);

    /**
     * Takes the VAT chosen for an item.
     * @param index - The index of the item.
     * @param key - The key of the VAT, undefined for none.
     */
    protected chooseVat(index: number, key: string | undefined): void {
        const chosen: VatModel | undefined = this.lastPreview()?.vatOptions.find(vat => this.getKey(vat) === key);
        const current: VatModel | undefined = this.vats()[index];
        if (chosen != undefined && current != undefined && this.getKey(chosen) !== this.getKey(current)) {
            this.changeVat(index, chosen);
        }
    }

    /**
     * Takes why an item has no VAT.
     * @param index - The index of the item.
     * @param exemptionReason - The reason, undefined for none.
     */
    protected changeReason(index: number, exemptionReason: string | undefined): void {
        const current: VatModel | undefined = this.vats()[index];
        if (current != undefined && (current.exemptionReason ?? '') !== (exemptionReason ?? '')) {
            this.changeVat(index, { ...current, exemptionReason });
        }
    }

    /**
     * Takes what the user changed of the rest.
     * @param value - The values of the form.
     */
    protected change({ total, textBeforeItems, textAfterItems }: Partial<VatInvoiceCorrection>): void {
        const preview: VatInvoiceCorrectionPreviewModel | undefined = this.lastPreview();
        this.correction.set({
            ...total == undefined ? {} : { total },
            ...this.isSameText(textBeforeItems, preview?.textBeforeItems) ? {} : { textBeforeItems: textBeforeItems ?? [] },
            ...this.isSameText(textAfterItems, preview?.textAfterItems) ? {} : { textAfterItems: textAfterItems ?? [] }
        });
    }

    /**
     * Issues the new invoice, and closes the dialog with it. A refusal of the api goes to the ErrorHandler.
     */
    protected async save(): Promise<void> {
        const value: Partial<VatInvoiceCorrection> | undefined = this.formValue();
        if (value?.total == undefined || this.isIncomplete() || !this.canIssue()) {
            return;
        }
        this.saving.set(true);
        try {
            this.dialogRef.close(await this.bookkeepingService.correctInvoiceVat(this.data.invoiceId, {
                vats: this.vats(),
                isTotalKept: value.total === 'KEPT',
                textBeforeItems: value.textBeforeItems ?? [],
                textAfterItems: value.textAfterItems ?? []
            }));
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits the submit.
            this.errorHandler.handleError(error);
        }
        finally {
            this.saving.set(false);
        }
    }

    private changeVat(index: number, changed: VatModel): void {
        this.chosenVats.set(this.vats().map((vat, i) => i === index ? changed : vat));
    }

    private isSameInput(
        a: VatInvoiceCorrectionPreviewInputModel | undefined,
        b: VatInvoiceCorrectionPreviewInputModel | undefined
    ): boolean {
        const resolveKey: (input: VatInvoiceCorrectionPreviewInputModel | undefined) => string = input => {
            return JSON.stringify([input?.isTotalKept, input?.vats?.map(vat => this.getKey(vat))]);
        };
        return resolveKey(a) === resolveKey(b);
    }

    private isSameText(a: string[] | undefined, b: string[] | undefined): boolean {
        return JSON.stringify(a ?? []) === JSON.stringify(b ?? []);
    }

    private getKey({ kind, categoryCode, rate }: VatModel): string {
        return `${kind ?? ''} ${categoryCode} ${rate}`;
    }

    // the user gives the reason only where the api leaves it open. What was sold to a customer abroad comes with its own.
    private needsReason(vat: VatModel): boolean {
        const option: VatModel | undefined = this.lastPreview()?.vatOptions.find(candidate => this.getKey(candidate) === this.getKey(vat));
        return CATEGORIES_WITH_REASON.has(vat.categoryCode) && !option?.exemptionReason;
    }

    // doesn't look at the options, as they come with the preview, which waits for the reasons.
    private isReasonMissing({ categoryCode, exemptionReason }: VatModel): boolean {
        return CATEGORIES_WITH_REASON.has(categoryCode) && !exemptionReason?.trim();
    }

    private formatVat(vat: VatModel): string {
        if (vat.rate !== 0) {
            return this.labels.rate(this.rateFormat.format(vat.rate / 100));
        }
        return this.findUncharged(vat)?.displayName ?? this.resolveCategory(vat);
    }

    // what the label of an option leaves open.
    private describeVat(vat: VatModel): string | undefined {
        if (vat.rate === 0) {
            return this.findUncharged(vat)?.description;
        }
        // the rate alone says it but for the taxes of a region, which have rates as well
        return vat.categoryCode === 'S' ? this.findKind(vat)?.displayName : this.resolveCategory(vat);
    }

    // what was sold, for something its kind says the reason for no VAT of.
    private findUncharged(vat: VatModel): VatSaleKindModel | undefined {
        return this.needsReason(vat) ? undefined : this.findKind(vat);
    }

    private findKind({ kind }: VatModel): VatSaleKindModel | undefined {
        return this.lastPreview()?.kinds.find(({ name }) => name === kind);
    }

    private resolveCategory({ categoryCode }: VatModel): string {
        const categories: Record<string, string> = this.config.labels.fiscalYears.vatCategories;
        return categories[categoryCode] ?? categoryCode;
    }

    private formatAmount(amount: string): string {
        return BookkeepingAmountUtilities.format(amount, this.format);
    }
}
