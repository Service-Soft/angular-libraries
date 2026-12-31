import { Component, computed, resource, ResourceRef, Signal } from '@angular/core';
import { BookkeepingDayUtilities, BookkeepingFiscalYearUtilities, BookkeepingOverviewLabels, BookkeepingViewDirective } from '@service-soft/ngx-bookkeeping/api';
import { BarChartComponent } from '@service-soft/ui/bar-chart';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { LoadingDirective } from '@service-soft/ui/loading';
import { MetricComponent } from '@service-soft/ui/metric';
import { BookkeepingMonthlyResultsModel, BookkeepingSettingsModel, FiscalYearModel } from 'zibri-contract';

import { OverviewMetric } from './overview-metric.model';
import { OverviewView } from './overview-view.model';

/**
 * The overview of the books of provideBookkeepingConfig, like on a dashboard: `<ngx-bookkeeping-overview />`. It shows
 * the revenue, the expenses and the result of a fiscal year, the one of today at first, the result of the month of
 * today while it is in it, and the revenue and the expenses of each month as a chart. The api answers them with
 * `monthlyResultsRoute` of its bookkeeping controller, from zibri 3.5 on. With the texts `overview` of
 * provideBookkeepingConfig.
 */
@Component({
    selector: 'ngx-bookkeeping-overview',
    templateUrl: './bookkeeping-overview.component.html',
    imports: [BarChartComponent, EmptyStateComponent, InputSelectComponent, LoadingDirective, MetricComponent],
    host: { class: 'block' }
})
export class BookkeepingOverviewComponent extends BookkeepingViewDirective {
    /**
     * The texts of the overview.
     */
    protected readonly labels: BookkeepingOverviewLabels = this.config.labels.overview;

    private readonly results: ResourceRef<BookkeepingMonthlyResultsModel | undefined> = resource({
        params: () => this.selectedFiscalYearId(),
        loader: async ({ params }) => await this.bookkeepingService.resolveMonthlyResults(params)
    });

    /**
     * How the amounts are written: with the currency of the books. Undefined until the settings are loaded.
     */
    protected readonly amountFormat: Signal<Intl.NumberFormatOptions | undefined> = computed(() => {
        const settings: BookkeepingSettingsModel | undefined = this.settings.hasValue() ? this.settings.value() : undefined;
        return settings == undefined ? undefined : { style: 'currency', currency: settings.currency };
    });

    /**
     * The overview of the fiscal year that shows, undefined while it loads, also for another fiscal year.
     */
    protected readonly view: Signal<OverviewView | undefined> = computed(() => {
        const results: BookkeepingMonthlyResultsModel | undefined = this.results.hasValue() ? this.results.value() : undefined;
        const fiscalYear: FiscalYearModel | undefined = this.fiscalYear();
        if (results == undefined || fiscalYear == undefined || results.fiscalYearId !== fiscalYear.id) {
            return undefined;
        }
        const name: string = BookkeepingFiscalYearUtilities.resolveLabel(fiscalYear, this.config.dateFormat, this.locale);
        // the months are days at midnight UTC, so they are written in UTC, whatever the time zone of the browser
        const monthFormat: Intl.DateTimeFormat = new Intl.DateTimeFormat(this.locale, { month: 'short', timeZone: 'UTC' });
        return {
            metrics: this.resolveMetrics(results, name),
            chartLabel: this.labels.chart(name),
            months: results.months.map(month => monthFormat.format(month.from)),
            series: [
                { name: this.labels.revenue, values: results.months.map(month => Number(month.revenue)) },
                { name: this.labels.expenses, values: results.months.map(month => Number(month.expenses)) }
            ]
        };
    });

    /**
     * Whether the books or the overview are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => {
        return this.results.isLoading() || this.settings.isLoading() || this.fiscalYears.isLoading();
    });

    /**
     * Whether the books or the overview couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => {
        return [this.results, this.settings, this.fiscalYears].some(loaded => loaded.error() != undefined);
    });

    // the sums of the fiscal year, and the result of the month of today while it is one of the fiscal year.
    private resolveMetrics(results: BookkeepingMonthlyResultsModel, fiscalYear: string): OverviewMetric[] {
        const hint: string = this.labels.fiscalYearHint(fiscalYear);
        const metrics: OverviewMetric[] = [
            { label: this.labels.revenue, value: Number(results.revenue), hint },
            { label: this.labels.expenses, value: Number(results.expenses), hint },
            { label: this.labels.result, value: Number(results.result), hint }
        ];
        const today: number = BookkeepingDayUtilities.resolveToday().getTime();
        const month: BookkeepingMonthlyResultsModel['months'][number] | undefined = results.months
            .find(candidate => candidate.from.getTime() <= today && today <= candidate.until.getTime());
        if (month != undefined) {
            const monthFormat: Intl.DateTimeFormat = new Intl.DateTimeFormat(this.locale, { month: 'long', year: 'numeric', timeZone: 'UTC' });
            metrics.push({ label: this.labels.resultThisMonth, value: Number(month.result), hint: monthFormat.format(month.from) });
        }
        return metrics;
    }
}