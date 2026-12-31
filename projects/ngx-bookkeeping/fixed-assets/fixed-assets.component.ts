import { booleanAttribute, Component, computed, inject, Injector, input, InputSignalWithTransform, Signal } from '@angular/core';
import { BookkeepingDayUtilities, BookkeepingFixedAssetsLabels, BookkeepingViewDirective } from '@service-soft/ngx-bookkeeping/api';
import { EntityAction, formAction } from '@service-soft/ngx-entity/entity';
import { EntityTableColumnInput, EntityTableComponent } from '@service-soft/ngx-entity/table';
import { DialogService } from '@service-soft/ui/dialog';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { FixedAssetValueChangeKind } from 'zibri-contract';

import { FixedAssetDisposal } from './fixed-asset-disposal.model';
import { FixedAssetScheduleDialogData } from './fixed-asset-schedule-dialog-data.model';
import { FixedAssetScheduleDialogComponent } from './fixed-asset-schedule-dialog.component';
import { FixedAssetValueChange } from './fixed-asset-value-change.model';
import { FixedAssetValueChangesDialogData } from './fixed-asset-value-changes-dialog-data.model';
import { FixedAssetValueChangesDialogComponent } from './fixed-asset-value-changes-dialog.component';
import { FixedAsset } from './fixed-asset.entity';
import { FixedAssetService } from './fixed-asset.service';

/**
 * The fixed assets of the books of provideBookkeepingConfig, a page at a time: `<ngx-fixed-assets [canManage]="…" />`,
 * an ngx-entity-table of the FixedAssetService, with what each cost, has been depreciated and is still worth. An asset
 * opens to be read, with its depreciation schedule. With `canManage`, like with `bookkeeping.fixed-assets.manage`, a new
 * asset is recorded in a dialog, whose depreciation the api posts at the end of each month, one in use is corrected by
 * the asset that replaces it, written down or up when its value changed, and disposed of, like when it was sold or
 * scrapped, which is undone where it was a mistake. An asset is never changed or deleted.
 */
@Component({
    selector: 'ngx-fixed-assets',
    templateUrl: './fixed-assets.component.html',
    imports: [EmptyStateComponent, EntityTableComponent],
    // here rather than in the root, so it reads with the BookkeepingService of the config of where it is used.
    providers: [FixedAssetService],
    host: { class: 'block' }
})
export class FixedAssetsComponent extends BookkeepingViewDirective {
    private readonly dialogService: DialogService = inject(DialogService);

    private readonly injector: Injector = inject(Injector);

    /**
     * Reads and writes the fixed assets.
     */
    protected readonly service: FixedAssetService = inject(FixedAssetService);

    /**
     * Whether the user may record, correct, write down or up and dispose of fixed assets, like with `bookkeeping.fixed-assets.manage`.
     * The canManageFixedAssets of provideBookkeepingConfig by default.
     */
    readonly canManage: InputSignalWithTransform<boolean, unknown> = input(
        this.config.canManageFixedAssets,
        { transform: booleanAttribute }
    );

    /**
     * The texts of the fixed assets.
     */
    protected readonly labels: BookkeepingFixedAssetsLabels = this.config.labels.fixedAssets;

    /**
     * How many fixed assets a page has.
     */
    protected readonly pageSize: number = this.config.pageSize;

    /**
     * The columns: the name, the day of acquisition, the cost, the useful life, what has been depreciated, the book
     * value and the state.
     */
    // the values read the format of the currency as they show, so that the columns stay the same once it loads, which
    // would load the page again.
    protected readonly columns: EntityTableColumnInput<FixedAsset>[] = [
        'name',
        { key: 'acquisitionDate', value: asset => this.formatDay(BookkeepingDayUtilities.resolveDay(asset.acquisitionDate)) },
        { key: 'cost', value: asset => this.formatMoney(String(asset.cost)), align: 'end' },
        {
            key: 'usefulLifeMonths',
            value: ({ usefulLifeMonths }) => usefulLifeMonths == undefined ? this.labels.noUsefulLife : this.labels.months(usefulLifeMonths),
            align: 'end'
        },
        { key: 'depreciated', label: this.labels.depreciated, value: asset => this.formatMoney(asset.depreciated), align: 'end' },
        { key: 'bookValue', label: this.labels.bookValue, value: asset => this.formatMoney(asset.bookValue), align: 'end' },
        { key: 'disposalDate', label: this.labels.status, value: asset => this.resolveStatus(asset) }
    ];

    /**
     * What a new asset starts with: the currency of the books once they loaded, which its cost steps by.
     */
    protected readonly createValues: Signal<Partial<FixedAsset>> = computed(() => {
        const currency: string | undefined = this.settings.hasValue() ? this.settings.value()?.currency : undefined;
        return currency == undefined ? {} : { currency };
    });

    /**
     * Shows the depreciation schedule of an asset, once the format of the currency loaded. One that doesn't wear out has none.
     */
    private readonly scheduleAction: EntityAction<FixedAsset> = {
        label: this.labels.schedule,
        name: asset => this.labels.scheduleOf(asset.name),
        shown: asset => asset.doesNotWearOut !== true,
        enabled: () => this.format() != undefined,
        run: async asset => await this.openSchedule(asset)
    };

    /**
     * Corrects an asset in use by the one that replaces it, in the form of an asset that starts with its values. An
     * asset is corrected once.
     */
    private readonly correctAction: EntityAction<FixedAsset> = formAction<FixedAsset, FixedAsset>({
        label: this.labels.correct,
        name: asset => this.labels.correctOf(asset.name),
        shown: asset => this.isInUse(asset),
        form: {
            entity: () => FixedAsset,
            paragraphs: [this.labels.correctText],
            values: asset => ({ ...asset, ...this.createValues() })
        },
        run: async (asset, correction) => await this.service.correct(asset, correction),
        after: 'reload'
    });

    /**
     * Disposes of an asset in use, like one sold or scrapped, on the day the form asks for.
     */
    private readonly disposeAction: EntityAction<FixedAsset> = formAction<FixedAsset, FixedAssetDisposal>({
        label: this.labels.dispose,
        name: asset => this.labels.disposeOf(asset.name),
        shown: asset => this.isInUse(asset),
        form: {
            entity: () => FixedAssetDisposal,
            paragraphs: [this.labels.disposeText],
            values: asset => ({ leavesWithBusiness: asset.leavesWithBusiness })
        },
        run: async (asset, disposal) => await this.service.dispose(asset, disposal),
        after: 'reload'
    });

    /**
     * Undoes the disposal of an asset recorded by mistake, once the user confirmed it.
     */
    private readonly undoDisposalAction: EntityAction<FixedAsset> = {
        label: this.labels.undoDisposal,
        name: asset => this.labels.undoDisposalOf(asset.name),
        shown: asset => asset.disposalDate != undefined,
        confirm: {
            title: this.config.undoFixedAssetDisposalConfirmDialogData.title,
            ...this.config.undoFixedAssetDisposalConfirmDialogData.paragraphs == undefined
                ? {}
                : { paragraphs: this.config.undoFixedAssetDisposalConfirmDialogData.paragraphs },
            color: this.config.undoFixedAssetDisposalConfirmDialogData.confirmButtonColor ?? 'primary'
        },
        run: async asset => {
            await this.service.undoDisposal(asset);
        },
        after: 'reload'
    };

    /**
     * Writes an asset in use down, like a machine that broke or a goodwill that lost its value.
     */
    private readonly writeDownAction: EntityAction<FixedAsset> = formAction<FixedAsset, FixedAssetValueChange>({
        label: this.labels.writeDown,
        name: asset => this.labels.writeDownOf(asset.name),
        shown: asset => this.isInUse(asset),
        form: {
            entity: () => FixedAssetValueChange,
            paragraphs: [this.labels.writeDownText],
            values: asset => this.resolveValueChangeValues(asset, FixedAssetValueChangeKind.WRITE_DOWN)
        },
        run: async (asset, change) => await this.service.changeValue(asset, FixedAssetValueChangeKind.WRITE_DOWN, change),
        after: 'reload'
    });

    /**
     * Writes an asset in use up that was written down before, once the reason is gone.
     */
    private readonly writeUpAction: EntityAction<FixedAsset> = formAction<FixedAsset, FixedAssetValueChange>({
        label: this.labels.writeUp,
        name: asset => this.labels.writeUpOf(asset.name),
        shown: asset => this.isInUse(asset) && asset.canBeWrittenUp === true,
        form: {
            entity: () => FixedAssetValueChange,
            paragraphs: [this.labels.writeUpText],
            values: asset => this.resolveValueChangeValues(asset, FixedAssetValueChangeKind.WRITE_UP)
        },
        run: async (asset, change) => await this.service.changeValue(asset, FixedAssetValueChangeKind.WRITE_UP, change),
        after: 'reload'
    });

    /**
     * Shows the write-downs and write-ups of an asset, which are undone there while it is in use.
     */
    private readonly valueChangesAction: EntityAction<FixedAsset> = {
        label: this.labels.valueChanges,
        name: asset => this.labels.valueChangesOf(asset.name),
        enabled: () => this.format() != undefined,
        run: async asset => await this.openValueChanges(asset),
        after: 'reload'
    };

    /**
     * The actions in the menu of the dialog of an asset: its schedule and its write-downs and write-ups, and with
     * canManage correcting it, writing it down or up, disposing of it or undoing its disposal.
     */
    // in the dialog the rows open, not in the rows, which stay narrow
    protected readonly actions: Signal<EntityAction<FixedAsset>[]> = computed(() => {
        return this.canManage()
            ? [
                this.scheduleAction,
                this.valueChangesAction,
                this.correctAction,
                this.writeDownAction,
                this.writeUpAction,
                this.disposeAction,
                this.undoDisposalAction
            ]
            : [this.scheduleAction, this.valueChangesAction];
    });

    /**
     * Whether the settings couldn't be loaded, which the amounts are formatted by. The table says when the assets
     * couldn't be.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.settings.error() != undefined);

    /**
     * Resolves the heading of the dialog that shows an asset, which is only read.
     * @param asset - The asset.
     * @returns The heading, with its name.
     */
    protected readonly viewTitle: (asset: FixedAsset) => string = asset => this.labels.viewTitle(asset.name);

    // an asset disposed of or corrected doesn't change anymore.
    private isInUse(asset: Partial<FixedAsset>): boolean {
        return asset.disposalDate == undefined && asset.correctedByAssetId == undefined;
    }

    // what the form of a write-down or a write-up starts with, beside what the user enters.
    private resolveValueChangeValues(asset: FixedAsset, kind: FixedAssetValueChangeKind): Partial<FixedAssetValueChange> {
        const acquisitionDay: Date = BookkeepingDayUtilities.resolveDay(asset.acquisitionDate);
        return { kind, accountId: asset.accountId, acquisitionDay, currency: this.createValues().currency };
    }

    // the state of an asset: in use, disposed of on its day, or corrected.
    private resolveStatus(asset: FixedAsset): string {
        if (asset.disposalDate != undefined) {
            return this.labels.disposedOn(this.formatDay(asset.disposalDate));
        }
        if (asset.correctedByAssetId != undefined) {
            return this.labels.corrected;
        }
        return asset.correctsAssetId == undefined ? this.labels.inUse : this.labels.correction;
    }

    // nothing while the format of the currency loads.
    private formatMoney(amount: string | undefined): string {
        const format: Intl.NumberFormat | undefined = this.format();
        return format == undefined || amount == undefined ? '' : this.formatAmount(amount, format);
    }

    private async openValueChanges(asset: FixedAsset): Promise<void> {
        const format: Intl.NumberFormat | undefined = this.format();
        if (format == undefined) {
            return;
        }
        const data: FixedAssetValueChangesDialogData = { asset, format, canUndo: this.canManage() && this.isInUse(asset) };
        await this.dialogService.open(FixedAssetValueChangesDialogComponent, data, {
            size: 'lg',
            heading: this.labels.valueChangesOf(asset.name),
            closeButton: true,
            injector: this.injector
        }).closed;
    }

    private async openSchedule(asset: FixedAsset): Promise<void> {
        const format: Intl.NumberFormat | undefined = this.format();
        if (format == undefined) {
            return;
        }
        const data: FixedAssetScheduleDialogData = { asset, format };
        await this.dialogService.open(FixedAssetScheduleDialogComponent, data, {
            size: 'lg',
            heading: this.labels.scheduleOf(asset.name),
            closeButton: true,
            injector: this.injector
        }).closed;
    }
}