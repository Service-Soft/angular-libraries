import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal, Signal, WritableSignal } from '@angular/core';
import { BookkeepingDayUtilities, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { ENTITY_DEFINITIONS_CONFIG, EntityClass, EntityDefinitionsConfig } from '@service-soft/ngx-entity/entity';
import { EntityService } from '@service-soft/ngx-entity/service';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { BookkeepingConformanceValuesModel,
    ErrorResponseBody,
    FiscalYearChangeModel,
    FiscalYearModel,
    PostingRuleSetModel,
    PostingRulesModel } from 'zibri-contract';

import { FiscalYearEdit } from './fiscal-year-edit.model';
import { FiscalYearFormService } from './fiscal-year-form.service';
import { FiscalYearFormUtilities } from './fiscal-year-form.utilities';

// the prefix of the paths of the problems of the api with the rules of a new rule set, which are inside its `rules`.
const RULES_PREFIX: string = 'rules.';

/**
 * Saves the changes of the dialog that changes a fiscal year, for its `ngx-entity-editor`: its details with
 * `updateFiscalYear` of the BookkeepingService, and its posting rules into its latest rule set, or as the first one of
 * the fiscal year, each only where it changed. The problems of the api with either show at their fields. Provided by the
 * dialog, which sets the fiscal year and its latest rule set once they are loaded.
 */
@Injectable()
export class FiscalYearEditService extends EntityService<FiscalYearEdit> {
    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly formService: FiscalYearFormService = inject(FiscalYearFormService);

    private readonly definitionsConfig: EntityDefinitionsConfig = inject(ENTITY_DEFINITIONS_CONFIG);

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly baseUrl: string = this.bookkeepingService.resolveFiscalYearsUrl();

    /**
     * The fiscal year as last saved.
     */
    readonly fiscalYear: WritableSignal<FiscalYearModel | undefined> = signal(undefined);

    /**
     * The latest rule set of the fiscal year as last saved, undefined while it has none.
     */
    readonly ruleSet: WritableSignal<PostingRuleSetModel | undefined> = signal(undefined);

    // the forms of the conformances decide its properties, which the api answers after the dialog opened.
    private readonly entityClass: Signal<EntityClass<FiscalYearEdit>> = computed(() => {
        return FiscalYearFormUtilities.resolveEditClass(this.formService.forms(), this.formService.requirements(), this.definitionsConfig);
    });

    // eslint-disable-next-line jsdoc/require-jsdoc
    get entity(): EntityClass<FiscalYearEdit> {
        return this.entityClass();
    }

    /**
     * Resolves the values of the form: the fiscal year and the rules of its latest rule set as last saved.
     * @returns The values, or undefined while the fiscal year isn't set.
     */
    resolveValues(): FiscalYearEdit | undefined {
        const fiscalYear: FiscalYearModel | undefined = this.fiscalYear();
        return fiscalYear == undefined ? undefined : this.toValues(fiscalYear, this.ruleSet()?.rules);
    }

    // the details first: a refusal of the rules then keeps them saved, and saving again only sends the rules. The rules
    // are compared as the api takes them, so a row the form leaves the same isn't sent.
    override async update(original: FiscalYearEdit, current: Partial<FiscalYearEdit>): Promise<FiscalYearEdit> {
        const values: FiscalYearEdit = { ...original, ...current };
        const fiscalYear: FiscalYearModel = await this.saveDetails(values);
        const rules: PostingRulesModel | undefined = JSON.stringify(this.toRules(values)) === JSON.stringify(this.toRules(original))
            ? this.ruleSet()?.rules
            : await this.saveRules(values);
        return this.toValues(fiscalYear, rules);
    }

    private async saveDetails(values: FiscalYearEdit): Promise<FiscalYearModel> {
        const saved: FiscalYearModel | undefined = this.fiscalYear();
        if (saved == undefined) {
            throw new Error('The fiscal year of the dialog isn\'t set.');
        }
        const change: FiscalYearChangeModel | undefined = this.resolveChange(saved, values);
        if (change == undefined) {
            return saved;
        }
        const fiscalYear: FiscalYearModel = await this.bookkeepingService.updateFiscalYear(saved.id, change);
        this.fiscalYear.set(fiscalYear);
        return fiscalYear;
    }

    private async saveRules(values: FiscalYearEdit): Promise<PostingRulesModel> {
        const latest: PostingRuleSetModel | undefined = this.ruleSet();
        const rules: PostingRulesModel = this.toRules(values);
        try {
            const saved: PostingRuleSetModel = latest == undefined
                ? await this.bookkeepingService.createPostingRuleSet({ fiscalYearId: values.id, rules })
                : await this.bookkeepingService.updatePostingRuleSet(latest.id, rules);
            this.ruleSet.set(saved);
            return saved.rules;
        }
        catch (error) {
            throw this.toRulesError(error);
        }
    }

    // a refusal of the api with the problems of the rules of a new rule set, at the paths of the form.
    private toRulesError(error: unknown): unknown {
        const body: ErrorResponseBody | undefined = ErrorResponseUtilities.findErrorResponseBody(error);
        if (!(error instanceof HttpErrorResponse) || body?.problems == undefined) {
            return error;
        }
        return new HttpErrorResponse({
            error: {
                ...body,
                problems: body.problems.map(problem => problem.key.startsWith(RULES_PREFIX)
                    ? { ...problem, key: problem.key.slice(RULES_PREFIX.length) }
                    : problem)
            },
            headers: error.headers,
            status: error.status,
            url: error.url ?? undefined
        });
    }

    // the values of the form, without the nulls of the api, which an emptied field has as undefined.
    private toValues(fiscalYear: FiscalYearModel, rules: PostingRulesModel | undefined): FiscalYearEdit {
        return {
            ...FiscalYearFormUtilities.resolvePostingRulesValues(rules),
            id: fiscalYear.id,
            start: BookkeepingDayUtilities.resolveLocalDate(fiscalYear.start),
            end: BookkeepingDayUtilities.resolveLocalDate(fiscalYear.end),
            balanceSheetNote: fiscalYear.balanceSheetNote ?? undefined,
            conformanceValues: fiscalYear.conformanceValues ?? undefined
        };
    }

    private toRules(values: FiscalYearEdit): PostingRulesModel {
        return FiscalYearFormUtilities.resolvePostingRules(values, this.ruleSet()?.rules, this.formService.unchargedKinds());
    }

    /* eslint-disable unicorn/no-null -- the api takes null for a value the fiscal year no longer has */

    // what changed of the details of the fiscal year as last saved, or undefined for nothing.
    private resolveChange(saved: FiscalYearModel, values: FiscalYearEdit): FiscalYearChangeModel | undefined {
        const note: string = values.balanceSheetNote?.trim() ?? '';
        const conformanceValues: BookkeepingConformanceValuesModel | undefined = this.resolveChangedValues(saved, values);
        const end: Date | undefined = values.end == undefined ? undefined : BookkeepingDayUtilities.resolveDay(values.end);
        const endChanged: boolean = end != undefined && end.getTime() !== saved.end.getTime();
        if (note === (saved.balanceSheetNote ?? '') && conformanceValues == undefined && !endChanged) {
            return undefined;
        }
        return {
            balanceSheetNote: note || null,
            ...conformanceValues == undefined ? {} : { conformanceValues },
            ...endChanged ? { end } : {}
        };
    }

    // the values of the conformances the user changed, each with all of its values, or undefined for none. A value the
    // user emptied is null: the api merges what it gets into what it has, so a missing one would stay.
    private resolveChangedValues(saved: FiscalYearModel, values: FiscalYearEdit): BookkeepingConformanceValuesModel | undefined {
        const stored: BookkeepingConformanceValuesModel = saved.conformanceValues ?? {};
        // the values of any conformance alike, as the form shows them: the contract types those zibri ships by name
        const edited: Partial<Record<string, Partial<Record<string, unknown>>>> = values.conformanceValues ?? {};
        const changed: [string, Partial<Record<string, unknown>>][] = Object.entries(edited)
            .map(([conformance, ofConformance]): [string, Partial<Record<string, unknown>>] => {
                const keys: string[] = Object.keys({ ...stored[conformance], ...ofConformance });
                return [conformance, Object.fromEntries(keys.map(key => [key, ofConformance?.[key] ?? null]))];
            })
            .filter(([conformance, ofConformance]) => {
                return JSON.stringify(ofConformance) !== JSON.stringify(this.withNulls(stored[conformance], ofConformance));
            });
        return changed.length ? Object.fromEntries(changed) : undefined;
    }

    // the values the fiscal year holds of a conformance, in the order and with the keys of those changed.
    private withNulls(
        stored: Partial<Record<string, unknown>> | undefined,
        changed: Partial<Record<string, unknown>>
    ): Partial<Record<string, unknown>> {
        return Object.fromEntries(Object.keys(changed).map(key => [key, stored?.[key] ?? null]));
    }
    /* eslint-enable unicorn/no-null */
}