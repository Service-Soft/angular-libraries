import { Component, computed, inject, LOCALE_ID, Signal } from '@angular/core';
import { BANK_CONFIG, BankAmountUtilities, BankMatchingLabels } from '@service-soft/ngx-bank/api';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { InputNumberComponent } from '@service-soft/ui/input-number';

import { type ManualMatch } from './manual-match.entity';

/**
 * Asks what a payment pays of an expense in another currency. Its label names that currency, as the amount above is in the one
 * of the transaction, and the text below it what that amount is at the rate the expense was recorded at. Only used by the
 * form of a match by hand.
 */
@Component({
    selector: 'ngx-match-target-amount-field',
    templateUrl: './match-target-amount-field.component.html',
    imports: [InputNumberComponent],
    host: { class: 'contents' }
})
export class MatchTargetAmountFieldComponent extends BaseEntityFieldDirective<ManualMatch, number> {
    private readonly labels: BankMatchingLabels = inject(BANK_CONFIG).labels.matching;

    private readonly locale: string = inject(LOCALE_ID);

    private readonly currency: Signal<string> = computed(() => this.entity().targetCurrency ?? '');

    /**
     * The label, with the currency of the expense.
     */
    protected override readonly label: Signal<string> = computed(() => this.labels.targetAmount(this.currency()));

    /**
     * The smallest amount of that currency.
     */
    protected readonly min: Signal<number> = computed(() => 10 ** -BankAmountUtilities.resolveFractionDigits(this.currency()));

    /**
     * What the amount of the match is at the rate the expense was recorded at, undefined without a rate or an amount.
     */
    protected override readonly hint: Signal<string | undefined> = computed(() => {
        const { currency, targetRate, amount }: Partial<ManualMatch> = this.entity();
        if (currency == undefined || targetRate == undefined || amount == undefined) {
            return undefined;
        }
        return this.labels.targetAmountHint(
            BankAmountUtilities.resolveFormat(currency, this.locale).format(amount),
            BankAmountUtilities.resolveFormat(this.currency(), this.locale).format(amount * Number(targetRate))
        );
    });
}
