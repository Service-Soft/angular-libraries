import { Component, computed, effect, ErrorHandler, inject, resource, ResourceRef, Signal, untracked } from '@angular/core';
import { BANK_CONFIG, BankMatchingLabels, BankService } from '@service-soft/ngx-bank/api';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { CalloutComponent } from '@service-soft/ui/callout';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { VatPaymentKindModel, VatPaymentQuestionModel } from 'zibri-contract';

import { type ManualMatch } from './manual-match.entity';

/**
 * What the api is asked about: a payment, and the account it is about to be booked to.
 */
type QuestionParams = {
    /**
     * The id of the transaction.
     */
    transactionId: string,
    /**
     * The id of the account.
     */
    accountId: string
};

/**
 * Asks what the VAT of a payment is that is matched with an account of the books, where the api needs it. The answer starts
 * with the one given last for the same recipient, which it says above. One whose payment needs an expense or an invoice says
 * so, and keeps the form from being sent. It shows nothing for an account the api doesn't ask about. Only used by the form of a match by
 * hand.
 */
@Component({
    selector: 'ngx-match-vat-field',
    templateUrl: './match-vat-field.component.html',
    imports: [CalloutComponent, InputSelectComponent],
    // one column that shrinks below its longest answer, which would be wider than a phone
    host: { class: 'grid grid-cols-1 gap-4 empty:hidden' }
})
export class MatchVatFieldComponent extends BaseEntityFieldDirective<ManualMatch, string> {
    private readonly bankService: BankService = inject(BankService);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    /**
     * The texts of the matching.
     */
    protected readonly labels: BankMatchingLabels = inject(BANK_CONFIG).labels.matching;

    private readonly params: Signal<QuestionParams | undefined> = computed(() => {
        const { transactionId, targetId }: Partial<ManualMatch> = this.entity();
        return transactionId == undefined || targetId == undefined ? undefined : { transactionId, accountId: targetId };
    }, { equal: (a, b) => a?.transactionId === b?.transactionId && a?.accountId === b?.accountId });

    private readonly loaded: ResourceRef<VatPaymentQuestionModel | undefined> = resource({
        params: this.params,
        loader: async ({ params }) => await this.bankService.findVatPaymentQuestion(params.accountId, params.transactionId)
    });

    /**
     * What the api needs to know, undefined where it takes the match without.
     */
    protected readonly question: Signal<VatPaymentQuestionModel | undefined> = computed(() => {
        const question: VatPaymentQuestionModel | undefined = this.loaded.hasValue() ? this.loaded.value() : undefined;
        return question?.isRequired === true ? question : undefined;
    });

    /**
     * The answers to choose from, each with what it means.
     */
    protected readonly options: Signal<InputOption<string>[]> = computed(() => {
        return (this.question()?.kinds ?? []).map(({ name, displayName, description }) => ({ value: name, label: displayName, description }));
    });

    private readonly kind: Signal<VatPaymentKindModel | undefined> = computed(() => {
        return this.question()?.kinds.find(({ name }) => name === this.value());
    });

    /**
     * What the answer means, once there is one. That of one whose payment needs an expense says what to do, and shows below
     * the select instead.
     */
    protected readonly description: Signal<string | undefined> = computed(() => {
        return this.kind()?.needsExpense === true ? undefined : this.kind()?.description;
    });

    /**
     * What to do instead of the match, for an answer whose payment needs an expense or an invoice.
     */
    protected readonly nextStep: Signal<string | undefined> = computed(() => {
        const { needsExpense, needsInvoice, description }: Partial<VatPaymentKindModel> = this.kind() ?? {};
        return needsExpense === true ? description : needsInvoice === true ? this.labels.vatOfSale : undefined;
    });

    /**
     * Whether the answer is the one given last.
     */
    protected readonly isProposed: Signal<boolean> = computed(() => {
        return this.value() != undefined && this.value() === this.question()?.proposedKind;
    });

    /**
     * Why the form isn't sent, while the payment needs an expense or an invoice, else the problem of the api.
     */
    protected readonly validation: Signal<(() => string) | undefined> = computed(() => {
        const { needsExpense, needsInvoice }: Partial<VatPaymentKindModel> = this.kind() ?? {};
        if (needsExpense === true) {
            return () => this.labels.vatNeedsExpense;
        }
        return needsInvoice === true ? () => this.labels.vatNeedsInvoice : this.problemValidation();
    });

    constructor() {
        super();
        // what was said of one account says nothing of another
        effect(() => {
            const question: VatPaymentQuestionModel | undefined = this.question();
            untracked(() => this.value.set(question?.proposedKind ?? undefined));
        });
        effect(() => {
            const error: Error | undefined = this.loaded.error();
            if (error != undefined) {
                this.errorHandler.handleError(error);
            }
        });
    }
}