import { Component, inject, input, InputSignal, output, OutputEmitterRef } from '@angular/core';
import { BANK_CONFIG, BankConfig, BankMatchingLabels } from '@service-soft/ngx-bank/api';
import { BadgeComponent } from '@service-soft/ui/badge';
import { ButtonComponent } from '@service-soft/ui/button';

import { MatchReasonsComponent } from './match-reasons.component';
import { MatchSuggestionView } from './match-suggestion-view.model';

/**
 * A suggestion of the matching, with the button that opens its review. Only used by the matching.
 */
@Component({
    selector: 'ngx-bank-match-suggestion',
    templateUrl: './match-suggestion.component.html',
    imports: [BadgeComponent, ButtonComponent, MatchReasonsComponent],
    host: { class: 'grid gap-2' }
})
export class MatchSuggestionComponent {
    private readonly config: BankConfig = inject(BANK_CONFIG);

    /**
     * The suggestion.
     */
    readonly suggestion: InputSignal<MatchSuggestionView> = input.required<MatchSuggestionView>();

    /**
     * Emits when the user wants to review the suggestion.
     */
    readonly reviewing: OutputEmitterRef<void> = output<void>();

    /**
     * The texts of the matching.
     */
    protected readonly labels: BankMatchingLabels = this.config.labels.matching;
}