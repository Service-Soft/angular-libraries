import { Component, computed, inject, input, InputSignal, LOCALE_ID, Signal } from '@angular/core';
import { faArrowRightLong } from '@fortawesome/free-solid-svg-icons/faArrowRightLong';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';

import { ChangeValueUtilities } from './change-value.utilities';
import { ChangeView } from './change-view.model';
import { ChangesConfig, ChangesLabels } from './changes-config.model';
import { CHANGES_CONFIG } from './changes-config.provider';
import { ValueChange } from './value-change.model';

/**
 * The values that changed, each with its value before and after, formatted like the change sets show them: dates with
 * their day and time in the LOCALE_ID of the app, or in the dateFormat of provideChangesConfig, lists of simple values on one line, objects as indented json and a dash for
 * no value. Takes the changes of a change set as well as those an approval request would make:
 * `<ngx-changes [changes]="changeSet.changes" />`. Shows nothing without changes.
 */
@Component({
    selector: 'ngx-changes',
    templateUrl: './changes.component.html',
    imports: [IconComponent],
    host: {
        class: 'block'
    }
})
export class ChangesComponent {
    private readonly config: ChangesConfig = inject(CHANGES_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    /**
     * The changes to show.
     */
    readonly changes: InputSignal<ValueChange[]> = input.required<ValueChange[]>();

    /**
     * The texts to show.
     */
    protected readonly labels: ChangesLabels = this.config.labels;

    /**
     * The arrow between the values before and after.
     */
    protected readonly arrow: IconDefinition = faArrowRightLong;

    /**
     * The changes, formatted for reading.
     */
    protected readonly views: Signal<ChangeView[]> = computed(() => this.changes().map(change => ({
        key: change.key,
        previousValue: ChangeValueUtilities.format(change.previousValue, this.config.dateFormat, this.locale),
        newValue: ChangeValueUtilities.format(change.newValue, this.config.dateFormat, this.locale)
    })));
}