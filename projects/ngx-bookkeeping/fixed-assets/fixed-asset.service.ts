import { inject, Injectable } from '@angular/core';
import { BookkeepingAmountUtilities, BookkeepingDayUtilities, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { EntityPageQuery, EntityService } from '@service-soft/ngx-entity/service';
import { FilterConfig,
    FixedAssetDepreciationMethod,
    FixedAssetDepreciationMonthModel,
    FixedAssetDetailsModel,
    FixedAssetInputModel,
    FixedAssetProposalModel,
    FixedAssetValueChangeKind,
    FixedAssetValueChangeModel,
    OrderConfig,
    PaginationResult } from 'zibri-contract';

import { FixedAssetDisposal } from './fixed-asset-disposal.model';
import { FixedAssetValueChange } from './fixed-asset-value-change.model';
import { FixedAsset } from './fixed-asset.entity';

/**
 * Reads and writes the fixed assets of the books of provideBookkeepingConfig for ngx-entity, like for its table and the
 * dialogs of their form, through the BookkeepingService: a page of them, the latest acquired first. Creating records an
 * asset, whose depreciation the api posts. An asset is never changed or deleted: correcting it records the one that
 * replaces it, and disposing of it posts what it is still worth off, both routes of their own.
 * Not provided in the root: the view of this entry point that uses it provides its own, and a component of yours that
 * uses it, like one that records an asset from an expense, adds it to its providers.
 */
@Injectable()
export class FixedAssetService extends EntityService<FixedAsset> {
    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly entity: typeof FixedAsset = FixedAsset;

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly baseUrl: string = this.bookkeepingService.resolveFixedAssetsUrl();

    // the api orders them by the day they were acquired alone, the latest first
    override readonly order: false = false;

    override async resolvePage(
        query: EntityPageQuery<FixedAsset, FilterConfig<FixedAsset>, OrderConfig<FixedAsset>>
    ): Promise<PaginationResult<FixedAsset>> {
        const page: PaginationResult<FixedAssetDetailsModel> = await this.bookkeepingService.resolveFixedAssets(query.page, query.limit);
        return { ...page, items: page.items.map(asset => this.toEntity(asset)) };
    }

    override async resolveById(id: string): Promise<FixedAsset> {
        return this.toEntity(await this.bookkeepingService.resolveFixedAsset(id));
    }

    /**
     * Records a fixed asset, from the expense its expenseId names, if any.
     * @param values - The values of the form.
     * @returns The asset.
     */
    override async create(values: Partial<FixedAsset>): Promise<FixedAsset> {
        return this.toEntity(await this.bookkeepingService.createFixedAsset(await this.toInput(values)));
    }

    /**
     * Corrects a fixed asset by the one that replaces it, from the same expense.
     * @param asset - The asset.
     * @param values - The values of the form of the correction.
     * @returns The asset recorded in its place.
     */
    async correct(asset: FixedAsset, values: Partial<FixedAsset>): Promise<FixedAsset> {
        const input: FixedAssetInputModel = await this.toInput({ ...values, expenseId: asset.expenseId });
        return this.toEntity(await this.bookkeepingService.correctFixedAsset(asset.id, input));
    }

    /**
     * Disposes of a fixed asset, like one sold or scrapped, which posts what it is still worth off on that day.
     * @param asset - The asset.
     * @param disposal - The values of the form of the disposal.
     * @returns The asset disposed of.
     */
    async dispose(asset: FixedAsset, disposal: Partial<FixedAssetDisposal>): Promise<FixedAsset> {
        if (disposal.date == undefined) {
            throw new Error('A disposal needs its day.');
        }
        const date: Date = BookkeepingDayUtilities.resolveDay(disposal.date);
        return this.toEntity(await this.bookkeepingService.disposeFixedAsset(asset.id, {
            date,
            ...disposal.businessGivenUp === true ? { businessGivenUp: true } : {}
        }));
    }

    /**
     * Undoes the disposal of a fixed asset recorded by mistake.
     * @param asset - The asset, disposed of.
     * @returns The asset, in use again.
     */
    async undoDisposal(asset: FixedAsset): Promise<FixedAsset> {
        return this.toEntity(await this.bookkeepingService.cancelFixedAssetDisposal(asset.id));
    }

    /**
     * Writes a fixed asset down or up, on a day or with the entry that posted it already.
     * @param asset - The asset.
     * @param kind - Whether it is written down or up.
     * @param change - The values of the form.
     * @returns The asset.
     */
    async changeValue(asset: FixedAsset, kind: FixedAssetValueChangeKind, change: Partial<FixedAssetValueChange>): Promise<FixedAsset> {
        const { amount, date, entryId } = change;
        if (amount == undefined || (date == undefined && entryId == undefined)) {
            throw new Error('A write-down or a write-up needs its amount and its day or its entry.');
        }
        return this.toEntity(await this.bookkeepingService.createFixedAssetValueChange(asset.id, {
            kind,
            amount: await this.resolveDecimal(amount, change.currency),
            // the api takes the day of the entry
            ...entryId == undefined ? { date: date == undefined ? undefined : BookkeepingDayUtilities.resolveDay(date) } : { entryId }
        }));
    }

    /**
     * Loads the write-downs and write-ups of a fixed asset, those undone included.
     * @param asset - The asset.
     * @returns The write-downs and write-ups.
     */
    async resolveValueChanges(asset: FixedAsset): Promise<FixedAssetValueChangeModel[]> {
        return await this.bookkeepingService.resolveFixedAssetValueChanges(asset.id);
    }

    /**
     * Undoes a write-down or a write-up of a fixed asset.
     * @param asset - The asset.
     * @param changeId - The id of the write-down or the write-up.
     * @returns The asset.
     */
    async undoValueChange(asset: FixedAsset, changeId: string): Promise<FixedAsset> {
        return this.toEntity(await this.bookkeepingService.cancelFixedAssetValueChange(asset.id, changeId));
    }

    /**
     * Loads the depreciation of each month of a fixed asset, posted or still to come.
     * @param asset - The asset.
     * @returns The months, the first first.
     */
    async resolveSchedule(asset: FixedAsset): Promise<FixedAssetDepreciationMonthModel[]> {
        return await this.bookkeepingService.resolveFixedAssetSchedule(asset.id);
    }

    /**
     * Resolves what a fixed asset bought by an expense starts with: its account, day and cost as the expense posted
     * them, which only the useful life is missing of.
     * @param expenseId - The id of the expense, recorded on an asset account.
     * @returns The values of the form.
     */
    async resolveProposal(expenseId: string): Promise<Partial<FixedAsset>> {
        const proposal: FixedAssetProposalModel = await this.bookkeepingService.resolveFixedAssetProposal(expenseId);
        return {
            name: proposal.name,
            accountId: proposal.accountId,
            acquisitionDate: BookkeepingDayUtilities.resolveLocalDate(proposal.acquisitionDate),
            cost: Number(proposal.cost),
            expenseId
        };
    }

    override getLabel(asset: Partial<FixedAsset>): string {
        return asset.name ?? '';
    }

    // the asset as the form shows it: its day of acquisition as the local day the date inputs take, its cost a number.
    private toEntity(model: FixedAssetDetailsModel): FixedAsset {
        return Object.assign(new FixedAsset(), {
            id: model.id,
            name: model.name,
            accountId: model.accountId,
            acquisitionDate: BookkeepingDayUtilities.resolveLocalDate(model.acquisitionDate),
            cost: Number(model.cost),
            doesNotWearOut: model.method === FixedAssetDepreciationMethod.NONE,
            ...model.usefulLifeMonths == undefined ? {} : { usefulLifeMonths: model.usefulLifeMonths },
            depreciated: model.depreciated,
            bookValue: model.bookValue,
            canBeWrittenUp: model.canBeWrittenUp,
            leavesWithBusiness: model.leavesWithBusiness,
            ...model.expenseId == undefined ? {} : { expenseId: model.expenseId },
            ...model.disposalDate == undefined ? {} : { disposalDate: model.disposalDate },
            ...model.correctsAssetId == undefined ? {} : { correctsAssetId: model.correctsAssetId },
            ...model.correctedByAssetId == undefined ? {} : { correctedByAssetId: model.correctedByAssetId }
        });
    }

    // what the api takes of the values of the form, which only submits with everything required.
    private async toInput(values: Partial<FixedAsset>): Promise<FixedAssetInputModel> {
        const { name, accountId, acquisitionDate, cost, usefulLifeMonths, doesNotWearOut } = values;
        if (
            name == undefined || accountId == undefined || acquisitionDate == undefined
            || cost == undefined || (usefulLifeMonths == undefined && doesNotWearOut !== true)
        ) {
            throw new Error('A fixed asset needs its name, account, day of acquisition, cost and useful life, unless it doesn\'t wear out.');
        }
        return {
            name: name.trim(),
            accountId,
            acquisitionDate: BookkeepingDayUtilities.resolveDay(acquisitionDate),
            cost: await this.resolveDecimal(cost, values.currency),
            // the months stay in the values of the form when the user says afterwards that it doesn't wear out
            ...doesNotWearOut === true ? { method: FixedAssetDepreciationMethod.NONE } : { usefulLifeMonths },
            ...values.expenseId == undefined ? {} : { expenseId: values.expenseId }
        };
    }

    // an amount of a form as the api takes it, in the currency of the books.
    private async resolveDecimal(amount: number, currency: string | undefined): Promise<string> {
        const fractionDigits: number = BookkeepingAmountUtilities
            .resolveCurrencyFractionDigits(currency ?? (await this.bookkeepingService.resolveSettings()).currency);
        const minorUnits: number = BookkeepingAmountUtilities.resolveMinorUnits(amount, fractionDigits);
        return BookkeepingAmountUtilities.resolveDecimal(minorUnits, fractionDigits);
    }
}