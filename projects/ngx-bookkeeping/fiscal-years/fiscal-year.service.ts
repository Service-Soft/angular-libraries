import { inject, Injectable, LOCALE_ID } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingConfig, BookkeepingFiscalYearUtilities, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { EntityListUtilities, EntityPageQuery, EntityService } from '@service-soft/ngx-entity/service';
import { FilterConfig, FiscalYearModel, OrderConfig, PaginationResult } from 'zibri-contract';

import { FiscalYear } from './fiscal-year.entity';

/**
 * Reads the fiscal years of the books of provideBookkeepingConfig for ngx-entity, like for its table, through the
 * BookkeepingService: all of them at once, the latest first, as the books have few, each with whether it is
 * `deletable`, and deletes one. The api adds and changes them with what it proposes, which the dialogs of
 * `ngx-fiscal-years` do.
 * Not provided in the root: the view of this entry point that uses it provides its own, and a component of yours that
 * uses it adds it to its providers.
 */
@Injectable()
export class FiscalYearService extends EntityService<FiscalYear> {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly entity: typeof FiscalYear = FiscalYear;

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly baseUrl: string = this.bookkeepingService.resolveFiscalYearsUrl();

    // the api answers every fiscal year at once
    override readonly paged: boolean = false;

    // the latest first, as the api answers them the other way round
    override readonly order: false = false;

    override async resolvePage(
        query: EntityPageQuery<FiscalYear, FilterConfig<FiscalYear>, OrderConfig<FiscalYear>>
    ): Promise<PaginationResult<FiscalYear>> {
        const fiscalYears: FiscalYearModel[] = await this.bookkeepingService.resolveFiscalYears();
        const entities: FiscalYear[] = fiscalYears
            .map((fiscalYear, index) => this.toEntity(fiscalYear, index === fiscalYears.length - 1))
            .reverse();
        return EntityListUtilities.resolvePage(entities, query, this.filter);
    }

    override async delete(entity: FiscalYear): Promise<void> {
        await this.bookkeepingService.deleteFiscalYear(entity.id);
    }

    /**
     * Gets what a fiscal year is called, like '2026', or its first and last day for one that is no calendar year.
     * @param fiscalYear - The fiscal year.
     * @returns The name, empty without its days.
     */
    override getLabel(fiscalYear: Partial<FiscalYear>): string {
        const { start, end } = fiscalYear;
        return start == undefined || end == undefined
            ? ''
            : BookkeepingFiscalYearUtilities.resolveLabel({ start, end }, this.config.dateFormat, this.locale);
    }

    private toEntity(model: FiscalYearModel, isLatest: boolean): FiscalYear {
        return Object.assign(new FiscalYear(), model, {
            deletable: isLatest && model.closedAt == undefined && model.lastSequence === 0 && model.reopenings === 0,
            isLatest
        });
    }
}