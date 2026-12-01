import { Component, inject, input, InputSignal, output, OutputEmitterRef } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingCommonLabels, BookkeepingConfig, BookkeepingJournalLabels } from '@service-soft/ngx-bookkeeping/api';
import { BadgeComponent } from '@service-soft/ui/badge';
import { ButtonComponent } from '@service-soft/ui/button';
import { ScrollRegionDirective } from '@service-soft/ui/scroll-region';

import { JournalEntryView } from './journal-entry-view.model';

/**
 * An entry of the journal with its lines, and the button that reverses it. Only used by the journal.
 */
@Component({
    selector: 'ngx-journal-entry',
    templateUrl: './journal-entry.component.html',
    imports: [BadgeComponent, ButtonComponent, ScrollRegionDirective],
    host: { class: 'grid gap-2' }
})
export class JournalEntryComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    /**
     * The entry.
     */
    readonly entry: InputSignal<JournalEntryView> = input.required<JournalEntryView>();

    /**
     * Emits when the user wants to reverse the entry.
     */
    readonly reversing: OutputEmitterRef<void> = output<void>();

    /**
     * The texts of the journal.
     */
    protected readonly labels: BookkeepingJournalLabels = this.config.labels.journal;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;
}
