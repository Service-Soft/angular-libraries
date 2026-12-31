import { Component, computed, ErrorHandler, inject, input, InputSignal, linkedSignal, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { APPROVAL_REQUESTS_CONFIG, ApprovalRequestsConfig, ApprovalRequestService } from '@service-soft/ngx-approval-requests/api';
import { ApprovalRequestComponent } from '@service-soft/ngx-approval-requests/approval-request';
import { BankAmountUtilities, BankMatchingLabels, BankMatchUtilities, BankViewDirective } from '@service-soft/ngx-bank/api';
import { EntityActionService } from '@service-soft/ngx-entity/action';
import { EntityActionWithForm, formAction } from '@service-soft/ngx-entity/entity';
import { ButtonComponent } from '@service-soft/ui/button';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { ListComponent, ListItemComponent } from '@service-soft/ui/list';
import { LoadingDirective } from '@service-soft/ui/loading';
import { ApprovalRequestDetailsModel, BankMatchModel, BankMatchTargetType, BankTransactionModel, BankTransactionSuggestionModel } from 'zibri-contract';

import type { ManualMatch } from './manual-match.entity';
import { MatchSuggestionView } from './match-suggestion-view.model';
import { MatchSuggestionComponent } from './match-suggestion.component';

/**
 * What the matching loads the matches and the suggestions of a transaction for: the transaction, and the changes and
 * decisions of the app, after which they load again.
 */
type MatchingParams = {
    /**
     * The id of the transaction.
     */
    transactionId: string,
    /**
     * The revision of the BankService.
     */
    revision: number,
    /**
     * The last decision of the ApprovalRequestService, like on a suggestion reviewed here.
     */
    decision: ApprovalRequestDetailsModel | undefined
};

/**
 * The matching of a transaction of the api of provideBankConfig: `<ngx-bank-matching [transaction]="transaction" />`.
 * It shows what of the transaction is open, and the matches the api suggests for it that wait for a decision, the most
 * confident first, each with its target, score, reasons, amount and the payment difference it accepts. A suggestion
 * opens the review of its approval request in ngx-approval-requests, where a person approves or rejects it. A match
 * with an account of the books is marked, as the api never approves one on its own. The user proposes a match of their
 * own as well, with an invoice, an expense or an account of the books found by the BankService, and has the api
 * suggest matches again.
 */
@Component({
    selector: 'ngx-bank-matching',
    templateUrl: './bank-matching.component.html',
    imports: [
        ApprovalRequestComponent,
        ButtonComponent,
        HeadingComponent,
        ListComponent,
        ListItemComponent,
        LoadingDirective,
        MatchSuggestionComponent
    ],
    providers: [
        // the form of a match by hand is a dialog of the matching
        EntityActionService,
        {
            // the review is headed below the suggestions it is opened from, whatever level the approval requests have.
            provide: APPROVAL_REQUESTS_CONFIG,
            useFactory: (): ApprovalRequestsConfig => {
                const matching: BankMatchingComponent = inject(BankMatchingComponent);
                return { ...inject(APPROVAL_REQUESTS_CONFIG, { skipSelf: true }), headingLevel: matching.sectionLevel() };
            }
        }
    ],
    host: { class: 'block' }
})
export class BankMatchingComponent extends BankViewDirective {
    private readonly approvalRequestService: ApprovalRequestService = inject(ApprovalRequestService);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly actionService: EntityActionService = inject(EntityActionService);

    /**
     * The transaction to match.
     */
    readonly transaction: InputSignal<BankTransactionModel> = input.required<BankTransactionModel>();

    /**
     * The level of the headings of the suggestions and the form. The review of a suggestion is headed one below.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input<HeadingLevel>(this.config.headingLevel);

    /**
     * The level of the heading of the review.
     */
    readonly sectionLevel: Signal<HeadingLevel> = computed(() => this.getSectionLevel(this.headingLevel()));

    /**
     * The texts of the matching.
     */
    protected readonly labels: BankMatchingLabels = this.config.labels.matching;

    private readonly params: Signal<MatchingParams> = computed(() => ({
        transactionId: this.transaction().id,
        revision: this.bankService.revision(),
        decision: this.approvalRequestService.lastDecision()
    }));

    private readonly matches: ResourceRef<BankMatchModel[] | undefined> = resource({
        params: this.params,
        loader: async ({ params }) => await this.bankService.resolveMatches(params.transactionId)
    });

    private readonly suggestions: ResourceRef<BankTransactionSuggestionModel[] | undefined> = resource({
        params: this.params,
        loader: async ({ params }) => await this.bankService.resolveSuggestions(params.transactionId)
    });

    /**
     * Whether the matches or the suggestions are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.matches.isLoading() || this.suggestions.isLoading());

    /**
     * Whether the matches or the suggestions couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => {
        return this.matches.error() != undefined || this.suggestions.error() != undefined;
    });

    /**
     * What of the transaction is open, as a decimal string, undefined until its matches are loaded.
     */
    protected readonly openAmount: Signal<string | undefined> = computed(() => {
        const matches: BankMatchModel[] | undefined = this.matches.hasValue() ? this.matches.value() : undefined;
        return matches == undefined ? undefined : BankMatchUtilities.resolveOpenAmount(this.transaction(), matches);
    });

    /**
     * What the view says about what is open, undefined until it is known.
     */
    protected readonly openText: Signal<string | undefined> = computed(() => {
        const open: string | undefined = this.openAmount();
        if (open == undefined) {
            return undefined;
        }
        if (Number(open) === 0) {
            return this.labels.matchedInFull;
        }
        // both with the sign of the transaction, like its amount everywhere else.
        const { amount, currency } = this.transaction();
        const signedOpen: string = BankAmountUtilities.getSigned(open, amount);
        return this.labels.open(this.formatAmount(signedOpen, currency), this.formatAmount(amount, currency));
    });

    private readonly scoreFormat: Intl.NumberFormat = new Intl.NumberFormat(this.locale, { style: 'percent', maximumFractionDigits: 0 });

    /**
     * The suggestions waiting for a decision.
     */
    protected readonly suggestionViews: Signal<MatchSuggestionView[]> = computed(() => {
        const suggestions: BankTransactionSuggestionModel[] = this.suggestions.hasValue() ? this.suggestions.value() ?? [] : [];
        return suggestions.map(suggestion => this.toSuggestionView(suggestion));
    });

    /**
     * The id of the approval request whose review shows, undefined while none does. It closes with another
     * transaction, and stays after a decision, so the review shows its outcome.
     */
    protected readonly reviewedId: WritableSignal<string | undefined> = linkedSignal<string, string | undefined>({
        source: () => this.transaction().id,
        computation: () => undefined
    });

    /**
     * What the view last said, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    /**
     * Whether the api is suggesting matches again.
     */
    protected readonly suggesting: WritableSignal<boolean> = signal(false);

    /**
     * Whether the user can propose a match by hand: once it is known what of the transaction is open, while something
     * is.
     */
    protected readonly canMatchByHand: Signal<boolean> = computed(() => {
        const open: string | undefined = this.openAmount();
        return open != undefined && Number(open) !== 0;
    });

    /**
     * Proposes a match of the user, in a form that starts with an invoice and what of the transaction is open, and says
     * so once it is proposed. It then waits for a decision like the suggestions.
     */
    protected async matchByHand(): Promise<void> {
        const open: string | undefined = this.openAmount();
        if (open == undefined) {
            return;
        }
        const { id, currency, amount, instructedAmount, instructedCurrency } = this.transaction();
        // what the bank says was paid is of the whole transaction, not of a rest
        const isWhole: boolean = Number(open) === Math.abs(Number(amount));
        const proposeMatch: EntityActionWithForm<BankTransactionModel> = formAction<BankTransactionModel, ManualMatch>({
            label: this.labels.propose,
            form: {
                // loaded once the user chose to match by hand
                entity: async () => (await import('./manual-match.entity')).ManualMatch,
                title: this.labels.manual,
                values: () => ({
                    transactionId: id,
                    currency,
                    open: Number(open),
                    received: Number(amount) > 0,
                    instructedAmount: isWhole ? instructedAmount ?? undefined : undefined,
                    instructedCurrency: isWhole ? instructedCurrency ?? undefined : undefined,
                    targetType: BankMatchTargetType.INVOICE,
                    amount: Number(open)
                })
            },
            run: async (transaction, values) => await this.proposeMatch(transaction, values)
        });
        this.announcement.set('');
        if (await this.actionService.run(proposeMatch, this.transaction())) {
            this.announcement.set(this.labels.proposed);
        }
    }

    /**
     * Opens the review of a suggestion, or closes it.
     * @param id - The id of its approval request, or undefined to close it.
     */
    protected review(id: string | undefined): void {
        this.reviewedId.set(id);
    }

    /**
     * Has the api suggest matches again, and says so once it did. The suggestions then load again.
     */
    protected async suggestAgain(): Promise<void> {
        this.suggesting.set(true);
        this.announcement.set('');
        try {
            await this.bankService.suggestMatches();
            this.announcement.set(this.labels.suggested);
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits the click.
            this.errorHandler.handleError(error);
        }
        finally {
            this.suggesting.set(false);
        }
    }

    // the form only submits with a target and an amount
    private async proposeMatch(transaction: BankTransactionModel, values: Partial<ManualMatch>): Promise<void> {
        const { targetType, targetId, amount, vatKind, convertedId, targetCurrency, targetAmount } = values;
        if (targetType == undefined || targetId == undefined || amount == undefined) {
            return;
        }
        const converted: string | undefined = convertedId !== targetId || targetCurrency == undefined || targetAmount == undefined
            ? undefined
            : this.resolveDecimal(targetAmount, targetCurrency);
        const reason: string = values.reason?.trim() ?? '';
        await this.bankService.proposeMatch(
            {
                transactionId: transaction.id,
                targetType,
                targetId,
                amount: this.resolveDecimal(amount, transaction.currency),
                ...converted == undefined || targetType !== BankMatchTargetType.EXPENSE ? {} : { targetAmount: converted },
                ...vatKind == undefined || targetType !== BankMatchTargetType.ACCOUNT ? {} : { vatKind }
            },
            reason === '' ? undefined : reason
        );
    }

    private resolveDecimal(amount: number, currency: string): string {
        const fractionDigits: number = BankAmountUtilities.resolveFractionDigits(currency);
        return BankAmountUtilities.resolveDecimal(BankAmountUtilities.resolveMinorUnits(amount, fractionDigits), fractionDigits);
    }

    private toSuggestionView(suggestion: BankTransactionSuggestionModel): MatchSuggestionView {
        const { currency } = this.transaction();
        const { requestId, targetType, summary, amount, confidence, reasons, paymentDifference } = suggestion;
        return {
            id: requestId,
            targetType: this.commonLabels.targetTypes[targetType],
            summary,
            amount: this.formatAmount(amount, currency),
            score: confidence == undefined ? undefined : this.labels.score(this.scoreFormat.format(confidence)),
            reasons: reasons.map(reason => this.config.matchReasons[reason] ?? reason),
            paymentDifference: paymentDifference == undefined ? undefined : this.formatAmount(paymentDifference, currency),
            needsPerson: targetType === BankMatchTargetType.ACCOUNT,
            reviewLabel: this.labels.reviewOf(summary)
        };
    }
}