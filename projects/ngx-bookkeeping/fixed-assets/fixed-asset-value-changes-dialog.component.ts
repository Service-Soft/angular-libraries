import { Component, computed, inject, LOCALE_ID, resource, ResourceRef, Signal } from '@angular/core';
import { BOOKKEEPING_CONFIG,
    BookkeepingAmountUtilities,
    BookkeepingCommonLabels,
    BookkeepingConfig,
    BookkeepingDayUtilities,
    BookkeepingFixedAssetsLabels } from '@service-soft/ngx-bookkeeping/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { ConfirmDialogComponent, DIALOG_DATA, DialogService } from '@service-soft/ui/dialog';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { LoadingDirective } from '@service-soft/ui/loading';
import { ScrollRegionDirective } from '@service-soft/ui/scroll-region';
import { FixedAssetValueChangeKind, FixedAssetValueChangeModel } from 'zibri-contract';

import { FixedAssetValueChangeRowView } from './fixed-asset-value-change-row-view.model';
import { FixedAssetValueChangesDialogData } from './fixed-asset-value-changes-dialog-data.model';
import { FixedAssetService } from './fixed-asset.service';

/**
 * The write-downs and write-ups of a fixed asset, the undone ones included, each of which can be undone, as
 * `GET /fixed-assets/:id/value-changes` answers them. Only used by the fixed assets.
 */
@Component({
    selector: 'ngx-fixed-asset-value-changes-dialog',
    templateUrl: './fixed-asset-value-changes-dialog.component.html',
    imports: [ButtonComponent, EmptyStateComponent, LoadingDirective, ScrollRegionDirective]
})
export class FixedAssetValueChangesDialogComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly service: FixedAssetService = inject(FixedAssetService);

    private readonly dialogService: DialogService = inject(DialogService);

    private readonly data: FixedAssetValueChangesDialogData = inject<FixedAssetValueChangesDialogData>(DIALOG_DATA);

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
    protected readonly label: string = this.labels.valueChangesOf(this.data.asset.name);

    /**
     * Whether they can be undone.
     */
    protected readonly canUndo: boolean = this.data.canUndo;

    private readonly changes: ResourceRef<FixedAssetValueChangeModel[] | undefined> = resource({
        loader: async () => await this.service.resolveValueChanges(this.data.asset)
    });

    /**
     * Whether the write-downs and write-ups are loading.
     */
    protected readonly loading: Signal<boolean> = computed(() => this.changes.isLoading());

    /**
     * Whether they couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.changes.error() != undefined);

    /**
     * The write-downs and write-ups, formatted.
     */
    protected readonly rows: Signal<FixedAssetValueChangeRowView[] | undefined> = computed(() => {
        const changes: FixedAssetValueChangeModel[] | undefined = this.changes.hasValue() ? this.changes.value() : undefined;
        return changes?.map(change => this.toRow(change));
    });

    /**
     * Undoes a write-down or a write-up, after the user confirmed it.
     * @param id - The id of the change.
     */
    protected async undo(id: string): Promise<void> {
        const undone: boolean = await this.dialogService.confirm(ConfirmDialogComponent, {
            ...this.config.undoFixedAssetValueChangeConfirmDialogData,
            run: async () => await this.service.undoValueChange(this.data.asset, id)
        });
        if (undone) {
            this.changes.reload();
        }
    }

    private toRow(change: FixedAssetValueChangeModel): FixedAssetValueChangeRowView {
        const day: string = this.formatDay(change.date);
        const kind: string = change.kind === FixedAssetValueChangeKind.WRITE_DOWN ? this.labels.writtenDown : this.labels.writtenUp;
        return {
            id: change.id,
            day,
            kind,
            amount: BookkeepingAmountUtilities.format(change.amount, this.data.format),
            undone: change.cancelledAt == undefined
                ? undefined
                : this.labels.valueChangeUndoneOn(
                    BookkeepingDayUtilities.formatMoment(change.cancelledAt, this.config.dateFormat, this.locale)
                ),
            undoLabel: this.labels.undoValueChangeOf(kind, day)
        };
    }

    private formatDay(day: Date): string {
        return BookkeepingDayUtilities.format(day, this.config.dateFormat, this.locale);
    }
}