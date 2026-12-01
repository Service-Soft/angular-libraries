import { Component, computed, input, InputSignal, linkedSignal, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { BankAmountUtilities, BankMatchingLabels, BankMatchTargetOption, BankViewDirective } from '@service-soft/ngx-bank/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';
import { InputAutocompleteComponent } from '@service-soft/ui/input-autocomplete';
import { InputNumberComponent } from '@service-soft/ui/input-number';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { BankMatchTargetType, BankTransactionModel } from 'zibri-contract';

/**
 * What the targets to choose from are searched for.
 */
type TargetParams = {
    /**
     * The type of the targets.
     */
    type: BankMatchTargetType,
    /**
     * What the user typed.
     */
    search: string
};

/**
 * What the search of the targets follows: the text of the target, and whether it is the label of a chosen one.
 */
type TargetSearch = {
    /**
     * The text of the target.
     */
    query: string,
    /**
     * Whether a target is chosen.
     */
    isChosen: boolean
};

/**
 * The form that proposes a match of the user: the type of the target, the target found by the findTargets of the
 * BankService among the invoices, expenses or accounts of the books, the amount, what of the transaction is open at
 * first, and why. Only used by the matching.
 */
@Component({
    selector: 'ngx-bank-manual-match',
    templateUrl: './manual-match.component.html',
    imports: [
        ButtonComponent,
        CalloutComponent,
        FormComponent,
        HeadingComponent,
        InputAutocompleteComponent,
        InputNumberComponent,
        InputSelectComponent,
        InputStringComponent
    ],
    host: { class: 'grid gap-3' }
})
export class ManualMatchComponent extends BankViewDirective {
    /**
     * The transaction to match.
     */
    readonly transaction: InputSignal<BankTransactionModel> = input.required<BankTransactionModel>();

    /**
     * What of the transaction is open, as a decimal string, undefined while it isn't known.
     */
    readonly openAmount: InputSignal<string | undefined> = input.required<string | undefined>();

    /**
     * The level of the heading of the form.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * The texts of the matching.
     */
    protected readonly labels: BankMatchingLabels = this.config.labels.matching;

    /**
     * The types of targets the user matches with.
     */
    protected readonly targetTypeOptions: InputOption<BankMatchTargetType>[] = Object.values(BankMatchTargetType)
        .map(type => ({ label: this.commonLabels.targetTypes[type], value: type }));

    /**
     * The type of target the user matches with, an invoice at first.
     */
    protected readonly targetType: WritableSignal<BankMatchTargetType | undefined> = signal(BankMatchTargetType.INVOICE);

    /**
     * What the user typed into the target. It starts over with another type.
     */
    protected readonly targetQuery: WritableSignal<string> = linkedSignal({ source: this.targetType, computation: () => '' });

    /**
     * The id of the target the user chose. It starts over with another type.
     */
    protected readonly targetId: WritableSignal<string | undefined> = linkedSignal<BankMatchTargetType | undefined, string | undefined>({
        source: this.targetType,
        computation: () => undefined
    });

    /**
     * What the target is called: the name of its type, like 'Invoice'.
     */
    protected readonly targetLabel: Signal<string> = computed(() => {
        const type: BankMatchTargetType | undefined = this.targetType();
        return type == undefined ? this.labels.targetType : this.commonLabels.targetTypes[type];
    });

    /**
     * Whether the user matches with an account of the books, which a person always confirms.
     */
    protected readonly isAccount: Signal<boolean> = computed(() => this.targetType() === BankMatchTargetType.ACCOUNT);

    // what the targets are searched for. Choosing a target makes its label the text, which no search of the api finds,
    // so the search it was chosen from stays, and with it the options that hold its label.
    private readonly search: Signal<string> = linkedSignal<TargetSearch, string>({
        source: () => ({ query: this.targetQuery(), isChosen: this.targetId() != undefined }),
        computation: (source, previous) => source.isChosen && previous != undefined ? previous.value : source.query.trim()
    });

    private readonly targets: ResourceRef<BankMatchTargetOption[] | undefined> = resource({
        params: (): TargetParams | undefined => {
            const type: BankMatchTargetType | undefined = this.targetType();
            return type == undefined ? undefined : { type, search: this.search() };
        },
        loader: async ({ params }) => await this.bankService.findTargets(params.type, params.search)
    });

    /**
     * The targets to choose from. The ones found last stay while the next search runs, so the list doesn't close while
     * the user types.
     */
    protected readonly targetOptions: Signal<InputOption<string>[]> = linkedSignal<
        BankMatchTargetOption[] | undefined,
        InputOption<string>[]
    >({
        source: () => this.targets.hasValue() ? this.targets.value() : undefined,
        computation: (targets, previous) => targets?.map(target => ({ label: target.label, value: target.id })) ?? previous?.value ?? []
    });

    private readonly fractionDigits: Signal<number> = computed(() => {
        return BankAmountUtilities.resolveFractionDigits(this.transaction().currency);
    });

    /**
     * The largest amount to match: what of the transaction is open.
     */
    protected readonly maxAmount: Signal<number | undefined> = computed(() => {
        const open: string | undefined = this.openAmount();
        return open == undefined ? undefined : Number(open);
    });

    /**
     * The amount to match, what of the transaction is open at first, and again once that changed.
     */
    protected readonly amount: WritableSignal<number | undefined> = linkedSignal(() => this.maxAmount());

    /**
     * The smallest amount to match, and the steps of it: the minor unit of the currency, like 0.01.
     */
    protected readonly step: Signal<number> = computed(() => 10 ** -this.fractionDigits());

    /**
     * Whether nothing of the transaction is open, so nothing more can be matched with it.
     */
    protected readonly isMatchedInFull: Signal<boolean> = computed(() => this.maxAmount() === 0);

    /**
     * The hint below the amount.
     */
    protected readonly amountHint: Signal<string | undefined> = computed(() => {
        const open: string | undefined = this.openAmount();
        return open == undefined ? undefined : this.labels.amountHint(this.formatAmount(open, this.transaction().currency));
    });

    /**
     * Why the user proposes the match.
     */
    protected readonly reason: WritableSignal<string> = signal('');

    /**
     * Whether the match is being proposed.
     */
    protected readonly proposing: WritableSignal<boolean> = signal(false);

    /**
     * Why the api refused the match, its paragraphs one per line, or undefined while it refused none.
     */
    protected readonly proposeError: WritableSignal<string | undefined> = signal(undefined);

    /**
     * What the form last said, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    /**
     * Proposes the match, which the form only submits with a target and an amount, and says so once it is proposed. It
     * then waits for a decision like the suggestions.
     */
    protected async propose(): Promise<void> {
        const targetType: BankMatchTargetType | undefined = this.targetType();
        const targetId: string | undefined = this.targetId();
        const amount: number | undefined = this.amount();
        if (targetType == undefined || targetId == undefined || amount == undefined) {
            return;
        }
        this.proposing.set(true);
        this.proposeError.set(undefined);
        this.announcement.set('');
        try {
            const reason: string = this.reason().trim();
            const fractionDigits: number = this.fractionDigits();
            const minorUnits: number = BankAmountUtilities.resolveMinorUnits(amount, fractionDigits);
            await this.bankService.proposeMatch(
                {
                    transactionId: this.transaction().id,
                    targetType,
                    targetId,
                    amount: BankAmountUtilities.resolveDecimal(minorUnits, fractionDigits)
                },
                reason === '' ? undefined : reason
            );
            this.targetId.set(undefined);
            this.targetQuery.set('');
            this.reason.set('');
            this.announcement.set(this.labels.proposed);
        }
        catch (error) {
            this.proposeError.set(this.resolveErrorMessage(error));
        }
        finally {
            this.proposing.set(false);
        }
    }
}