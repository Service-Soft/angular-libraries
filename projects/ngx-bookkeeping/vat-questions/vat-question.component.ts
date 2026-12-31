import { booleanAttribute, Component, computed, ErrorHandler, inject, Injector, input, InputSignal, InputSignalWithTransform, output, OutputEmitterRef, Signal, signal, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingContinuityUtilities, BookkeepingFileUtilities, BookkeepingPerformanceUtilities, BookkeepingDayUtilities, BookkeepingInputTaxObjectsLabels, BookkeepingService, BookkeepingVatInvoiceCorrectionLabels, BookkeepingVatLabels } from '@service-soft/ngx-bookkeeping/api';
import { InputTaxObject, InputTaxObjectService } from '@service-soft/ngx-bookkeeping/input-tax-objects';
import { InvoiceReplacementUtilities } from '@service-soft/ngx-bookkeeping/invoice-replacement';
import { VatReason, VatReasonUtilities } from '@service-soft/ngx-bookkeeping/vat-reason';
import { EntityActionService } from '@service-soft/ngx-entity/action';
import { formAction } from '@service-soft/ngx-entity/entity';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { ButtonComponent } from '@service-soft/ui/button';
import { DialogService } from '@service-soft/ui/dialog';
import { FormComponent } from '@service-soft/ui/form';
import { ExpenseVatAnswerModel, InvoiceModel, VatQuestionKind, VatQuestionModel } from 'zibri-contract';

import { VatInvoiceCorrectionDialogData } from './vat-invoice-correction-dialog-data.model';
import { VatQuestionAction } from './vat-question-action.model';
import { VatQuestionAnswer } from './vat-question-answer.model';
import { VatQuestionView } from './vat-question-view.model';
import { VatQuestionUtilities } from './vat-question.utilities';
import { VatRecordsDialogData } from './vat-records-dialog-data.model';

// the others are settled in the books, like by posting a payment, which their message says.
const FORM_KINDS: ReadonlySet<VatQuestionKind> = new Set([
    VatQuestionKind.RECEIVED,
    VatQuestionKind.PERFORMANCE,
    VatQuestionKind.CONTINUITY,
    VatQuestionKind.PURCHASE,
    VatQuestionKind.SALE,
    VatQuestionKind.VAT_NUMBER,
    VatQuestionKind.SALE_VAT_NUMBER,
    VatQuestionKind.REPLACEMENT
]);

let nextId: number = 0;

/**
 * An open question about the VAT with its answer: a form of the few values it needs, buttons that open a dialog, like the
 * one of what an entry means for the VAT, or the message alone where it is settled in the books. Only used by the open
 * questions.
 */
@Component({
    selector: 'ngx-vat-question',
    templateUrl: './vat-question.component.html',
    imports: [ButtonComponent, EntityFormComponent, FormComponent],
    // here rather than in the root, so they use the config and the dialogs of where the questions are.
    providers: [EntityActionService, InputTaxObjectService],
    host: { class: 'grid gap-3 py-2' }
})
export class VatQuestionComponent {
    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly dialogService: DialogService = inject(DialogService);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly injector: Injector = inject(Injector);

    private readonly actionService: EntityActionService = inject(EntityActionService);

    private readonly inputTaxObjectService: InputTaxObjectService = inject(InputTaxObjectService);

    private readonly correctionLabels: BookkeepingVatInvoiceCorrectionLabels = inject(BOOKKEEPING_CONFIG).labels.vatInvoiceCorrection;

    private readonly inputTaxLabels: BookkeepingInputTaxObjectsLabels = inject(BOOKKEEPING_CONFIG).labels.inputTaxObjects;

    /**
     * The question.
     */
    readonly view: InputSignal<VatQuestionView> = input.required<VatQuestionView>();

    /**
     * The currency of the books, undefined while it loads.
     */
    readonly currency: InputSignal<string | undefined> = input.required<string | undefined>();

    /**
     * Whether the user may answer it.
     */
    readonly canAnswer: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * Emits what to announce once the answer is saved.
     */
    readonly answered: OutputEmitterRef<string> = output<string>();

    /**
     * The texts of the VAT.
     */
    protected readonly labels: BookkeepingVatLabels = inject(BOOKKEEPING_CONFIG).labels.vat;

    /**
     * The id of the message, which describes the buttons, as every question has the same.
     */
    protected readonly messageId: string = `ngx-vat-question-${nextId++}`;

    /**
     * The class of the form.
     */
    protected readonly answerClass: typeof VatQuestionAnswer = VatQuestionAnswer;

    /**
     * The answer as far as the user gave it.
     */
    protected readonly answer: WritableSignal<Partial<VatQuestionAnswer>> = signal({});

    /**
     * The values of the form, with the question they answer.
     */
    protected readonly formValue: Signal<Partial<VatQuestionAnswer>> = computed(() => {
        const { question, expense }: VatQuestionView = this.view();
        return {
            ...this.answer(),
            kind: question.kind,
            offeredNumbers: question.replaceableInvoiceNumbers,
            rate: question.rate ?? 0,
            ...expense == undefined ? {} : { expense },
            ...question.invoiceId == undefined ? {} : { invoiceId: question.invoiceId }
        };
    });

    /**
     * The buttons that answer it in a dialog, none where a form answers it or the books settle it.
     */
    protected readonly actions: Signal<VatQuestionAction[]> = computed(() => {
        const { question, entry }: VatQuestionView = this.view();
        const isEnabled: boolean = this.currency() != undefined;
        switch (question.kind) {
            case VatQuestionKind.RECORDS: {
                return [{ label: this.labels.describeEntry, isEnabled: isEnabled && entry != undefined, run: async () => await this.describe() }];
            }
            case VatQuestionKind.INVOICE_VAT: {
                const correct: VatQuestionAction = { label: this.correctionLabels.correct, isEnabled, run: async () => await this.correctInvoice() };
                return VatQuestionUtilities.isAnsweredByEntry(question)
                    ? [
                        { label: this.labels.describeExempt, isEnabled: isEnabled && entry != undefined, run: async () => await this.describe() },
                        correct
                    ]
                    : [correct];
            }
            case VatQuestionKind.INPUT_TAX: {
                return question.inputTaxObjectId == undefined
                    ? [{ label: this.inputTaxLabels.addAsked, isEnabled, run: async () => await this.addInputTaxObject() }]
                    : [{ label: this.inputTaxLabels.changeAsked, isEnabled, run: async () => await this.changeInputTaxObject() }];
            }
            default: {
                return [];
            }
        }
    });

    /**
     * Whether what a dialog starts with is loading.
     */
    protected readonly opening: WritableSignal<boolean> = signal(false);

    /**
     * Whether a form answers it.
     */
    protected readonly hasForm: Signal<boolean> = computed(() => {
        const { kind, vatNumberCheckId }: VatQuestionModel = this.view().question;
        // without the check, only another invoice settles it
        return FORM_KINDS.has(kind) && (kind !== VatQuestionKind.VAT_NUMBER || vatNumberCheckId != undefined);
    });

    /**
     * Whether the answer is being saved.
     */
    protected readonly saving: WritableSignal<boolean> = signal(false);

    /**
     * Saves the answer of the form. A refusal of the api goes to the ErrorHandler, and the question stays.
     */
    protected async save(): Promise<void> {
        this.saving.set(true);
        try {
            if (await this.send()) {
                this.answered.emit(this.labels.answerSaved);
            }
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits the submit.
            this.errorHandler.handleError(error);
        }
        finally {
            this.saving.set(false);
        }
    }

    /**
     * Downloads the receipt of the expense, which states the days asked for.
     * @param receiptId - The id of the receipt.
     */
    protected async downloadReceipt(receiptId: string): Promise<void> {
        try {
            BookkeepingFileUtilities.save(await this.bookkeepingService.resolveReceiptFile(receiptId));
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits the click.
            this.errorHandler.handleError(error);
        }
    }

    // opens the form of what the entry means for the VAT, whose code loads only then.
    private async describe(): Promise<void> {
        const { entry, title } = this.view();
        const currency: string | undefined = this.currency();
        if (entry == undefined || currency == undefined) {
            return;
        }
        const { VatRecordsDialogComponent } = await import('./vat-records-dialog.component');
        const data: VatRecordsDialogData = { details: entry, currency, message: this.view().question.message };
        const saved: boolean | undefined = await this.dialogService.open<boolean>(VatRecordsDialogComponent, data, {
            size: 'lg',
            heading: this.labels.recordsTitle(title ?? ''),
            closeButton: true,
            injector: this.injector
        }).closed;
        if (saved) {
            this.answered.emit(this.labels.answerSaved);
        }
    }

    // opens the form of the invoice issued in place of the one asked about, whose code loads only then.
    private async correctInvoice(): Promise<void> {
        const { invoiceId, statementProblem, message }: VatQuestionModel = this.view().question;
        const currency: string | undefined = this.currency();
        if (invoiceId == undefined || currency == undefined) {
            return;
        }
        const { VatInvoiceCorrectionDialogComponent } = await import('./vat-invoice-correction-dialog.component');
        const data: VatInvoiceCorrectionDialogData = { invoiceId, problem: statementProblem, currency, message };
        const issued: InvoiceModel | undefined = await this.dialogService.open<InvoiceModel>(VatInvoiceCorrectionDialogComponent, data, {
            size: 'lg',
            heading: this.correctionLabels.correct,
            closeButton: true,
            injector: this.injector
        }).closed;
        if (issued != undefined) {
            this.answered.emit(this.correctionLabels.issued(issued.number));
        }
    }

    // opens the form of what is missing on the list of the input tax to correct, with what the books know of it.
    private async addInputTaxObject(): Promise<void> {
        const { fixedAssetId, expenseId }: VatQuestionModel = this.view().question;
        const values: Partial<InputTaxObject> | undefined = await this.load(async () => {
            if (fixedAssetId != undefined) {
                return await this.inputTaxObjectService.resolveProposal({ fixedAssetId });
            }
            return expenseId == undefined ? undefined : await this.inputTaxObjectService.resolveProposal({ expenseId });
        });
        if (values != undefined) {
            await this.askInputTax(
                this.inputTaxLabels.add,
                this.inputTaxLabels.addAsked,
                values,
                async object => await this.inputTaxObjectService.create(object)
            );
        }
    }

    // opens the form of what is on the list of the input tax to correct already. It can be right as it is but for the
    // expense that was corrected, which the form starts with, so that it saves without a change of the user.
    private async changeInputTaxObject(): Promise<void> {
        const { inputTaxObjectId }: VatQuestionModel = this.view().question;
        const loaded: [object: InputTaxObject, values: Partial<InputTaxObject>] | undefined = await this.load(async () => {
            return inputTaxObjectId == undefined ? undefined : await this.inputTaxObjectService.resolveWithCurrentExpense(inputTaxObjectId);
        });
        if (loaded != undefined) {
            const [object, values] = loaded;
            await this.askInputTax(
                this.inputTaxLabels.editTitle(object.name),
                this.inputTaxLabels.changeAsked,
                values,
                async changed => await this.inputTaxObjectService.update(object, changed)
            );
        }
    }

    private async askInputTax(
        title: string,
        label: string,
        values: Partial<InputTaxObject>,
        save: (values: Partial<InputTaxObject>) => Promise<InputTaxObject>
    ): Promise<void> {
        const { question }: VatQuestionView = this.view();
        const isSaved: boolean = await this.actionService.run(formAction<VatQuestionModel, InputTaxObject>({
            label,
            form: { entity: () => InputTaxObject, title, paragraphs: [question.message], values: () => values },
            run: async (_question, object) => await save(object)
        }), question);
        if (isSaved) {
            this.answered.emit(this.labels.answerSaved);
        }
    }

    // loads what a dialog starts with. What the api refuses goes to the ErrorHandler, and no dialog opens.
    private async load<V>(resolve: () => Promise<V>): Promise<V | undefined> {
        this.opening.set(true);
        try {
            return await resolve();
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits the click.
            this.errorHandler.handleError(error);
            return undefined;
        }
        finally {
            this.opening.set(false);
        }
    }

    // sends the answer, or answers false while it says too little, which the form doesn't submit.
    private async send(): Promise<boolean> {
        const { kind, expenseId, invoiceId, vatNumberCheckId, rate }: VatQuestionModel = this.view().question;
        const answer: Partial<VatQuestionAnswer> = this.answer();
        if (kind === VatQuestionKind.SALE_VAT_NUMBER) {
            return await this.sendVatNumber(answer.vatNumber?.trim());
        }
        if (kind === VatQuestionKind.VAT_NUMBER) {
            const explanation: string | undefined = answer.explanation?.trim();
            if (vatNumberCheckId == undefined || !explanation) {
                return false;
            }
            await this.bookkeepingService.explainVatNumber(vatNumberCheckId, { explanation });
            return true;
        }
        if (kind === VatQuestionKind.REPLACEMENT) {
            const numbers: string[] | undefined = InvoiceReplacementUtilities.resolveNumbers(answer);
            if (invoiceId == undefined || numbers == undefined) {
                return false;
            }
            await this.bookkeepingService.answerVatReplacement(invoiceId, { replacedInvoiceNumbers: numbers });
            return true;
        }
        if (kind === VatQuestionKind.SALE) {
            const kinds: string[] = (answer.saleKinds ?? []).filter(saleKind => saleKind != undefined);
            // none while what is asked still loads
            if (invoiceId == undefined || !kinds.length || kinds.length !== answer.saleKinds?.length) {
                return false;
            }
            await this.bookkeepingService.answerVatSale(invoiceId, { kinds });
            return true;
        }
        const ofExpense: ExpenseVatAnswerModel | undefined = this.resolveOfExpense(kind, rate ?? 0, answer);
        if (expenseId == undefined || ofExpense == undefined) {
            return false;
        }
        await this.bookkeepingService.answerExpenseVat(expenseId, ofExpense);
        return true;
    }

    // sends the VAT ID to what the question is about: an invoice, or an entry posted by hand.
    private async sendVatNumber(vatNumber: string | undefined): Promise<boolean> {
        const { invoiceId, entryId }: VatQuestionModel = this.view().question;
        if (!vatNumber) {
            return false;
        }
        if (invoiceId != undefined) {
            await this.bookkeepingService.answerInvoiceVatNumber(invoiceId, { vatNumber });
            return true;
        }
        if (entryId == undefined) {
            return false;
        }
        await this.bookkeepingService.answerEntryVatNumber(entryId, { vatNumber });
        return true;
    }

    private resolveOfExpense(kind: VatQuestionKind, rate: number, answer: Partial<VatQuestionAnswer>): ExpenseVatAnswerModel | undefined {
        switch (kind) {
            case VatQuestionKind.PURCHASE: {
                return this.resolveReason(rate, answer.vatReason);
            }
            case VatQuestionKind.CONTINUITY: {
                return answer.continuity == undefined ? undefined : BookkeepingContinuityUtilities.toModel(answer.continuity);
            }
            case VatQuestionKind.RECEIVED: {
                return answer.receivedOn == undefined ? undefined : { receivedOn: BookkeepingDayUtilities.resolveDay(answer.receivedOn) };
            }
            default: {
                return answer.performanceStart == undefined ? undefined : BookkeepingPerformanceUtilities.resolveDays(answer);
            }
        }
    }

    private resolveReason(rate: number, reason: VatReason = {}): ExpenseVatAnswerModel | undefined {
        const { countryId, vatKind, owedRate }: VatReason = reason;
        if (countryId == undefined) {
            return undefined;
        }
        if (vatKind == undefined) {
            // the country is the whole answer where nothing is asked about it, like for VAT of a supplier of the country of the books
            return rate !== 0 && VatReasonUtilities.findQuestion(reason, rate)?.kinds.length === 0 ? { countryId } : undefined;
        }
        // the country is sent also where the supplier says it, as the answer was given for it
        return { countryId, ...rate === 0 ? {} : { rate }, vatKind, ...owedRate == undefined ? {} : { owedRate } };
    }
}