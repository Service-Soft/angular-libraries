import { inject, Injectable } from '@angular/core';
import { BookkeepingAmountUtilities, BookkeepingDayUtilities, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { EntityListUtilities, EntityPageQuery, EntityService } from '@service-soft/ngx-entity/service';
import { ExpenseModel, FilterConfig, FixedAssetDetailsModel, InputTaxObjectDetailsModel, InputTaxObjectInputModel, InputTaxObjectModel, InputTaxObjectProposalModel, OrderConfig, PaginationResult } from 'zibri-contract';

import { InputTaxObject } from './input-tax-object.entity';
import { InputTaxObjectUtilities } from './input-tax-object.utilities';

// the api takes the VAT in whole cents.
const FRACTION_DIGITS: number = BookkeepingAmountUtilities.resolveCurrencyFractionDigits(undefined);

/**
 * Reads and writes the list of the input tax to correct of the books of provideBookkeepingConfig for ngx-entity, like for
 * its table and the dialogs of its form, through the BookkeepingService. The api answers the whole list, by name, which is
 * paged in the browser. Every change of it posts what the input tax is corrected by.
 * Not provided in the root: the view of this entry point that uses it provides its own, and a component of yours that uses
 * it adds it to its providers.
 */
@Injectable()
export class InputTaxObjectService extends EntityService<InputTaxObject> {
    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly entity: typeof InputTaxObject = InputTaxObject;

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly baseUrl: string = this.bookkeepingService.resolveInputTaxObjectsUrl();

    // the api orders them by name alone
    override readonly order: false = false;

    override async resolvePage(
        query: EntityPageQuery<InputTaxObject, FilterConfig<InputTaxObject>, OrderConfig<InputTaxObject>>
    ): Promise<PaginationResult<InputTaxObject>> {
        return EntityListUtilities.resolvePage(await this.resolveAll(), query, undefined);
    }

    override async resolveById(id: string): Promise<InputTaxObject> {
        const object: InputTaxObject | undefined = (await this.resolveAll()).find(candidate => candidate.id === id);
        if (object == undefined) {
            throw new Error(`Nothing on the list of the input tax to correct has the id ${id}.`);
        }
        return object;
    }

    /**
     * Adds something to the list, which posts what is corrected of it so far.
     * @param values - The values of the form.
     * @returns The object, without what is corrected.
     */
    override async create(values: Partial<InputTaxObject>): Promise<InputTaxObject> {
        return this.toEntity(await this.bookkeepingService.createInputTaxObject(this.toInput(values)));
    }

    /**
     * Changes something on the list, like with the day it was sold, which corrects what was posted for it.
     * @param original - The object as the server has it.
     * @param current - All its values, as the form holds them, without those the user emptied.
     * @returns The object, without what is corrected.
     */
    // the route takes all of it, not only what changed, as what one value may be depends on the others.
    override async update(original: InputTaxObject, current: Partial<InputTaxObject>): Promise<InputTaxObject> {
        return this.toEntity(await this.bookkeepingService.updateInputTaxObject(original.id, this.toInput(current)));
    }

    /**
     * Resolves something on the list with the expense that stands in place of the one it was bought with, if that was
     * corrected since, and with its VAT where the old one was the VAT of the whole expense.
     * @param id - The id of it.
     * @returns The object on the list, and the values its form starts with.
     */
    async resolveWithCurrentExpense(id: string): Promise<[object: InputTaxObject, values: Partial<InputTaxObject>]> {
        const object: InputTaxObject = await this.resolveById(id);
        const expenseId: string | undefined = object.expenseId == undefined ? undefined : await this.resolveCurrentExpenseId(object.expenseId);
        if (object.expenseId == undefined || expenseId == undefined || expenseId === object.expenseId) {
            return [object, object];
        }
        const [before, after]: Partial<InputTaxObject>[] = await Promise.all([
            this.resolveProposal({ expenseId: object.expenseId }),
            this.resolveProposal({ expenseId })
        ]);
        // a part of the expense, like one of several machines, is only known to the user
        const isWhole: boolean = object.quantity === 1 && before?.tax === object.tax;
        return [
            object,
            {
                ...object,
                expenseId,
                ...isWhole && after?.tax != undefined ? { tax: after.tax } : {},
                ...isWhole && after?.deducted != undefined ? { deducted: after.deducted } : {}
            }
        ];
    }

    /**
     * Takes something off the list, and what was posted for it back.
     * @param object - The object.
     */
    override async delete(object: InputTaxObject): Promise<void> {
        await this.bookkeepingService.deleteInputTaxObject(object.id);
    }

    /**
     * Resolves what the books know of a fixed asset or an expense whose input tax may have to be corrected.
     * @param of - The id of the one or the other.
     * @returns The values the form starts with, without the amounts the books don't hold and without how many things an expense is for.
     */
    async resolveProposal(of: { fixedAssetId: string } | { expenseId: string }): Promise<Partial<InputTaxObject>> {
        const proposal: InputTaxObjectProposalModel = await this.bookkeepingService.resolveInputTaxObjectProposal(of);
        const { name, kind, tax, deducted, quantity, firstUsedOn, usefulLifeMonths, fixedAssetId, expenseId }: InputTaxObjectProposalModel = proposal;
        // the form asks how an asset left that isn't in the register any longer
        const asset: FixedAssetDetailsModel | undefined = fixedAssetId == undefined
            ? undefined
            : await this.bookkeepingService.resolveFixedAsset(fixedAssetId);
        return {
            name,
            kind,
            ...quantity == undefined ? {} : { quantity },
            ...tax == undefined ? {} : { tax: Number(tax) },
            ...deducted == undefined ? {} : { deducted: Number(deducted) },
            ...firstUsedOn == undefined ? {} : { firstUsedOn: BookkeepingDayUtilities.resolveLocalDate(firstUsedOn) },
            ...usefulLifeMonths == undefined ? {} : { usefulLifeMonths },
            ...fixedAssetId == undefined ? {} : { fixedAssetId },
            ...expenseId == undefined ? {} : { expenseId },
            ...asset?.disposalDate == undefined ? {} : { goneOn: asset.disposalDate }
        };
    }

    override getLabel(object: Partial<InputTaxObject>): string {
        return object.name ?? '';
    }

    // an expense can be corrected several times, each time by a new one.
    private async resolveCurrentExpenseId(expenseId: string): Promise<string> {
        const { correctedByExpenseId }: ExpenseModel = await this.bookkeepingService.resolveExpense(expenseId);
        return correctedByExpenseId == undefined ? expenseId : await this.resolveCurrentExpenseId(correctedByExpenseId);
    }

    private async resolveAll(): Promise<InputTaxObject[]> {
        return (await this.bookkeepingService.findInputTaxObjects()).map(object => this.toEntity(object));
    }

    // the object as the form shows it: its days as the local days the date inputs take, its amounts numbers.
    private toEntity(model: InputTaxObjectModel & Partial<InputTaxObjectDetailsModel>): InputTaxObject {
        const { id, name, kind, tax, deducted, quantity, firstUsedOn, usefulLifeMonths, leftOn, end, fixedAssetId, expenseId } = model;
        const { goneOn, correctedUntil, corrections } = model;
        return Object.assign(new InputTaxObject(), {
            id,
            name,
            kind,
            tax: Number(tax),
            deducted: Number(deducted),
            quantity,
            ...firstUsedOn == undefined ? {} : { firstUsedOn: BookkeepingDayUtilities.resolveLocalDate(firstUsedOn) },
            ...usefulLifeMonths == undefined ? {} : { usefulLifeMonths },
            ...leftOn == undefined ? {} : { leftOn: BookkeepingDayUtilities.resolveLocalDate(leftOn) },
            ...end == undefined ? {} : { end },
            ...fixedAssetId == undefined ? {} : { fixedAssetId },
            ...expenseId == undefined ? {} : { expenseId },
            ...goneOn == undefined ? {} : { goneOn },
            ...correctedUntil == undefined ? {} : { correctedUntil },
            ...corrections == undefined ? {} : { corrections, corrected: this.resolveCorrected(corrections) }
        });
    }

    private resolveCorrected(corrections: InputTaxObjectDetailsModel['corrections']): string {
        return BookkeepingAmountUtilities.resolveSum(corrections.filter(({ isPosted }) => isPosted).map(({ tax }) => tax), FRACTION_DIGITS);
    }

    // what the api takes of the values of the form, which only submits with everything required. A value whose field doesn't
    // show, as another one was changed since, stays in the form, so only what shows is taken.
    private toInput(values: Partial<InputTaxObject>): InputTaxObjectInputModel {
        const { name, kind, tax, deducted, quantity, firstUsedOn, usefulLifeMonths, leftOn, leftQuantity, end, fixedAssetId, expenseId } = values;
        const isAsset: boolean = InputTaxObjectUtilities.isFixedAsset(values);
        const count: number | undefined = isAsset ? 1 : quantity;
        if (name == undefined || kind == undefined || tax == undefined || deducted == undefined || count == undefined) {
            throw new Error('Something on the list of the input tax to correct needs its name, its use, its VAT, what of it was deducted and its quantity.');
        }
        const isUsedOnce: boolean = InputTaxObjectUtilities.isUsedOnce(values);
        return {
            name: name.trim(),
            kind,
            tax: this.resolveDecimal(tax),
            deducted: this.resolveDecimal(deducted),
            quantity: count,
            ...firstUsedOn == undefined || isUsedOnce ? {} : { firstUsedOn: BookkeepingDayUtilities.resolveDay(firstUsedOn) },
            ...usefulLifeMonths == undefined || isUsedOnce || isAsset ? {} : { usefulLifeMonths },
            ...leftOn == undefined || isAsset ? {} : { leftOn: BookkeepingDayUtilities.resolveDay(leftOn) },
            ...leftQuantity == undefined || !InputTaxObjectUtilities.canLeaveInPart(values) ? {} : { leftQuantity },
            ...end == undefined || InputTaxObjectUtilities.findGoneOn(values) == undefined ? {} : { end },
            ...fixedAssetId == undefined ? {} : { fixedAssetId },
            ...expenseId == undefined ? {} : { expenseId }
        };
    }

    private resolveDecimal(amount: number): string {
        return BookkeepingAmountUtilities.resolveDecimal(
            BookkeepingAmountUtilities.resolveMinorUnits(amount, FRACTION_DIGITS),
            FRACTION_DIGITS
        );
    }
}
