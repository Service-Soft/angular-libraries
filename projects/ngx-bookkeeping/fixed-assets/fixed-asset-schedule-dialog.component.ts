import { Component, computed, inject, LOCALE_ID, resource, ResourceRef, Signal } from '@angular/core';
import { BOOKKEEPING_CONFIG,
    BookkeepingAmountUtilities,
    BookkeepingCommonLabels,
    BookkeepingConfig,
    BookkeepingDayUtilities,
    BookkeepingFixedAssetsLabels } from '@service-soft/ngx-bookkeeping/api';
import { DIALOG_DATA } from '@service-soft/ui/dialog';
import { LoadingDirective } from '@service-soft/ui/loading';
import { ScrollRegionDirective } from '@service-soft/ui/scroll-region';
import { FixedAssetDepreciationMonthModel } from 'zibri-contract';

import { FixedAssetScheduleDialogData } from './fixed-asset-schedule-dialog-data.model';
import { FixedAssetScheduleRowView } from './fixed-asset-schedule-row-view.model';
import { FixedAssetService } from './fixed-asset.service';

/**
 * The depreciation schedule of a fixed asset: each month of its useful life, or up to its disposal, with its
 * depreciation, what has been depreciated and what the asset is still worth after it, as `GET /fixed-assets/:id/schedule`
 * answers it. Only used by the fixed assets.
 */
@Component({
    selector: 'ngx-fixed-asset-schedule-dialog',
    templateUrl: './fixed-asset-schedule-dialog.component.html',
    imports: [LoadingDirective, ScrollRegionDirective]
})
export class FixedAssetScheduleDialogComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly service: FixedAssetService = inject(FixedAssetService);

    private readonly data: FixedAssetScheduleDialogData = inject<FixedAssetScheduleDialogData>(DIALOG_DATA);

    /**
     * The texts of the fixed assets.
     */
    protected readonly labels: BookkeepingFixedAssetsLabels = this.config.labels.fixedAssets;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;

    /**
     * What the table is called, with the name of the asset.
     */
    protected readonly label: string = this.labels.scheduleOf(this.data.asset.name);

    private readonly schedule: ResourceRef<FixedAssetDepreciationMonthModel[] | undefined> = resource({
        loader: async () => await this.service.resolveSchedule(this.data.asset)
    });

    /**
     * Whether the schedule is loading.
     */
    protected readonly loading: Signal<boolean> = computed(() => this.schedule.isLoading());

    /**
     * Whether the schedule couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.schedule.error() != undefined);

    /**
     * The months, formatted.
     */
    protected readonly rows: Signal<FixedAssetScheduleRowView[] | undefined> = computed(() => {
        const months: FixedAssetDepreciationMonthModel[] | undefined = this.schedule.hasValue() ? this.schedule.value() : undefined;
        return months?.map(month => ({
            day: BookkeepingDayUtilities.format(month.day, this.config.dateFormat, this.locale),
            amount: BookkeepingAmountUtilities.format(month.amount, this.data.format),
            valueChange: this.formatValueChange(month.extraordinary),
            depreciated: BookkeepingAmountUtilities.format(month.depreciated, this.data.format),
            bookValue: BookkeepingAmountUtilities.format(month.bookValue, this.data.format)
        }));
    });

    /**
     * Whether the asset is written down or up in a month, which has a column of its own only then.
     */
    protected readonly hasValueChanges: Signal<boolean> = computed(() => this.rows()?.some(row => row.valueChange !== '') ?? false);

    // the api states a write-down above 0, which takes value off the asset.
    private formatValueChange(extraordinary: string): string {
        if (BookkeepingAmountUtilities.isZero(extraordinary)) {
            return '';
        }
        const absolute: string = BookkeepingAmountUtilities.getAbsolute(extraordinary);
        return BookkeepingAmountUtilities.format(
            BookkeepingAmountUtilities.isNegative(extraordinary) ? absolute : `-${absolute}`,
            this.data.format
        );
    }
}