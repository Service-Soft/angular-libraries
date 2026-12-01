import { Component, inject, input, InputSignal } from '@angular/core';
import { BANK_CONFIG, BankConfig, BankMatchingLabels } from '@service-soft/ngx-bank/api';

/**
 * Why the api suggested a match, as a list. Only used by a suggestion of the matching.
 */
@Component({
    selector: 'ngx-bank-match-reasons',
    templateUrl: './match-reasons.component.html',
    host: { class: 'block text-body-sm text-on-surface-variant' }
})
export class MatchReasonsComponent {
    private readonly config: BankConfig = inject(BANK_CONFIG);

    /**
     * The reasons, each as the config calls it.
     */
    readonly reasons: InputSignal<string[]> = input.required<string[]>();

    /**
     * The texts of the matching.
     */
    protected readonly labels: BankMatchingLabels = this.config.labels.matching;
}