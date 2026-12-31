import { BookkeepingFiscalYearRequirementModel, NewFiscalYearModel, PostingRulesModel } from 'zibri-contract';

// the prefix of a path of the posting rules in a requirement.
const POSTING_RULES_PREFIX: string = 'postingRules.';

/**
 * What a fiscal year needs, as the api answers it with the proposal of the next one: whether a value is required on its
 * own, and the requirements a fiscal year doesn't meet. A requirement names the paths of its values, like
 * `conformanceValues.hgb-corporation.averageEmployees` or `postingRules.receivablesAccountId`.
 */
export abstract class FiscalYearRequirementUtilities {
    /**
     * Resolves whether a value needs to be given on its own, which its input then requires.
     * @param requirements - The requirements of the api.
     * @param path - The path of the value, like `balanceSheetNote` or `conformanceValues.hgb-corporation.averageEmployees`.
     * @returns Whether a requirement names only that path.
     */
    static resolveRequired(requirements: BookkeepingFiscalYearRequirementModel[], path: string): boolean {
        return requirements.some(requirement => requirement.paths.length === 1 && requirement.paths[0] === path);
    }

    /**
     * Resolves whether a rule of the posting rules needs to be given on its own.
     * @param requirements - The requirements of the api.
     * @param rule - The rule, like `receivablesAccountId`.
     * @returns Whether a requirement names only that rule.
     */
    static resolveRuleRequired(requirements: BookkeepingFiscalYearRequirementModel[], rule: keyof PostingRulesModel): boolean {
        return this.resolveRequired(requirements, `${POSTING_RULES_PREFIX}${rule}`);
    }

    /**
     * Finds the requirements a fiscal year doesn't meet: none of their paths has a value, which is not null, an array
     * that isn't empty, a text that isn't blank, and `true` for a boolean.
     * @param requirements - The requirements of the api.
     * @param fiscalYear - The fiscal year to add, with its posting rules.
     * @returns The requirements not met.
     */
    static findUnmet(
        requirements: BookkeepingFiscalYearRequirementModel[],
        fiscalYear: NewFiscalYearModel
    ): BookkeepingFiscalYearRequirementModel[] {
        return requirements.filter(requirement => !requirement.paths.some(path => this.resolveHasValue(this.findValue(fiscalYear, path))));
    }

    /**
     * Resolves the requirements without some of their paths, and without a requirement left without any, like those of
     * values a form leaves out.
     * @param requirements - The requirements of the api.
     * @param paths - The paths to leave out, like `conformanceValues.claim-waivers.waivedEntryId`.
     * @returns The requirements of the other paths.
     */
    static resolveRequirementsWithout(
        requirements: BookkeepingFiscalYearRequirementModel[],
        paths: string[]
    ): BookkeepingFiscalYearRequirementModel[] {
        return requirements
            .map(requirement => ({ ...requirement, paths: requirement.paths.filter(path => !paths.includes(path)) }))
            .filter(requirement => requirement.paths.length > 0);
    }

    /**
     * Resolves a fiscal year to add without the values at some paths, like those a form leaves out, which the user didn't
     * see.
     * @param fiscalYear - The fiscal year to add.
     * @param paths - The paths of the values to leave out, like `conformanceValues.claim-waivers.waivedEntryId`.
     * @returns A copy without them.
     */
    static resolveFiscalYearWithout(fiscalYear: NewFiscalYearModel, paths: string[]): NewFiscalYearModel {
        const res: NewFiscalYearModel = structuredClone(fiscalYear);
        for (const path of paths) {
            const keys: string[] = path.split('.');
            const key: string | undefined = keys.pop();
            const parent: unknown = this.findValue(res, keys.join('.'));
            if (key != undefined && typeof parent === 'object' && parent != undefined) {
                Reflect.deleteProperty(parent, key);
            }
        }
        return res;
    }

    // the value at a path of keys joined by dots, undefined where one is missing.
    private static findValue(fiscalYear: NewFiscalYearModel, path: string): unknown {
        let value: unknown = fiscalYear;
        for (const key of path.split('.')) {
            value = typeof value === 'object' && value != undefined ? Reflect.get(value, key) : undefined;
        }
        return value;
    }

    private static resolveHasValue(value: unknown): boolean {
        if (Array.isArray(value)) {
            return value.length > 0;
        }
        if (typeof value === 'boolean') {
            return value;
        }
        return typeof value === 'string' ? value.trim() !== '' : value != undefined;
    }
}