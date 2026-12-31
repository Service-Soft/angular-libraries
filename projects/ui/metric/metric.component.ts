import { Component, computed, inject, input, InputSignal, LOCALE_ID, Signal } from '@angular/core';

import { MetricConfig } from './metric-config.model';
import { METRIC_CONFIG } from './metric-config.provider';

/**
 * A key figure of an overview, like the revenue of this month, with what it is above it and an optional hint below it:
 * `<ui-metric label="Bank balance" [value]="12480.5" [format]="{ style: 'currency', currency: 'EUR' }" hint="as of
 * 31.03." />`. The value is written with Intl in the language of the app (LOCALE_ID) and shows as it is, without
 * counting up like a ui-stat. Place metrics next to each other with a grid of your own.
 * Unset inputs fall back to the values provided with provideMetricConfig.
 */
@Component({
    selector: 'ui-metric',
    templateUrl: './metric.component.html',
    host: {
        class: 'flex flex-col'
    }
})
export class MetricComponent {
    private readonly config: MetricConfig = inject(METRIC_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    /**
     * What the value is, above it, like 'Revenue this month'.
     */
    readonly label: InputSignal<string> = input.required<string>();

    /**
     * The value, like 12480.5.
     */
    readonly value: InputSignal<number> = input.required<number>();

    /**
     * How the value is written, like `{ style: 'currency', currency: 'EUR' }`. The default comes from
     * provideMetricConfig.
     */
    readonly format: InputSignal<Intl.NumberFormatOptions> = input<Intl.NumberFormatOptions>(this.config.format);

    /**
     * What helps to read the value, below it, like 'as of 31.03.'.
     */
    readonly hint: InputSignal<string | undefined> = input<string>();

    /**
     * The value as it shows.
     */
    protected readonly text: Signal<string> = computed(() => new Intl.NumberFormat(this.locale, this.format()).format(this.value()));
}