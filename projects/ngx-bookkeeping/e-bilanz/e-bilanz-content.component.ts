import { Component, computed, inject, input, InputSignal, linkedSignal, model, ModelSignal, Signal, WritableSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BookkeepingAccountUtilities, BookkeepingAmountUtilities, BookkeepingLink, E_BILANZ_CONFIG, EBilanzConfig, EBilanzReviewLabels } from '@service-soft/ngx-bookkeeping/api';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { LinkComponent } from '@service-soft/ui/link';
import { TabComponent, TabsComponent } from '@service-soft/ui/tabs';
import { EBilanzAccountingStandard, EBilanzContentModel, EBilanzFindingModel, EBilanzFixedAssetModel, EBilanzFixedAssetValueModel, EBilanzPositionModel } from 'zibri-contract';

import { EBilanzAccountView } from './e-bilanz-account-view.model';
import { EBilanzContentTab } from './e-bilanz-content-tab.type';
import { EBilanzFindingTarget } from './e-bilanz-finding-target.model';
import { EBilanzFixedAssetValues } from './e-bilanz-fixed-asset-values.type';
import { EBilanzFixedAssetView } from './e-bilanz-fixed-asset-view.model';
import { EBilanzFixedAssetsTableComponent } from './e-bilanz-fixed-assets-table.component';
import { EBilanzPositionView } from './e-bilanz-position-view.model';
import { EBilanzStatementTabView } from './e-bilanz-statement-tab-view.model';
import { EBilanzStatementTableComponent } from './e-bilanz-statement-table.component';
import { EBilanzStatementView } from './e-bilanz-statement-view.model';
import { EBilanzViewUtilities } from './e-bilanz-view.utilities';

// what a position the books don't state shows in place of its amount: NIL is no error, so it reads as nothing to state,
// and screen readers read the nil label instead
const NIL_MARK: string = '–';

// the label of a row, indented by its depth below the top, like the positions of a statement. Deeper rows keep the
// deepest indent.
const DEPTH_CLASSES: string[] = [
    'py-2 pe-3 ps-3 text-start wrap-break-word',
    'py-2 pe-3 ps-7 text-start wrap-break-word',
    'py-2 pe-3 ps-11 text-start wrap-break-word',
    'py-2 pe-3 ps-15 text-start wrap-break-word',
    'py-2 pe-3 ps-19 text-start wrap-break-word',
    'py-2 pe-3 ps-23 text-start wrap-break-word',
    'py-2 pe-3 ps-27 text-start wrap-break-word'
];

// a row with rows below it adds them up, which reads best set apart from them. An account reads as a detail of its
// position. A header cell is bold otherwise.
const WEIGHT_CLASSES: Record<'sum' | 'position' | 'account', string> = {
    sum: 'font-semibold',
    position: 'font-normal',
    account: 'font-normal text-on-surface-variant'
};

/**
 * The content of an E-Bilanz: the version of its taxonomy, its balance sheet and its company, and a tab each for its
 * balance sheet, its income statement with the appropriation of profits, and its statement of changes in fixed assets.
 * Each position is indented by its depth with its amount, NIL for one the books don't state, and the accounts it is
 * made of below it, and each row of the fixed assets by the row it is summed into. A finding links to the row of its
 * position by its id, and the E-Bilanz opens its tab through `tab`. Only used by the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-content',
    templateUrl: './e-bilanz-content.component.html',
    imports: [
        DataListComponent,
        EBilanzFixedAssetsTableComponent,
        EBilanzStatementTableComponent,
        LinkComponent,
        RouterLink,
        TabComponent,
        TabsComponent
    ],
    host: { class: 'grid gap-4' }
})
export class EBilanzContentComponent {
    private readonly config: EBilanzConfig = inject(E_BILANZ_CONFIG);

    /**
     * The content, of a preview or of the latest preparation.
     */
    readonly content: InputSignal<EBilanzContentModel> = input.required<EBilanzContentModel>();

    /**
     * What the content is, like a preview, shown above it.
     */
    readonly note: InputSignal<string> = input.required<string>();

    /**
     * How amounts are written.
     */
    readonly format: InputSignal<Intl.NumberFormat> = input.required<Intl.NumberFormat>();

    /**
     * What the ids of its rows start with, unique on the page.
     */
    readonly idPrefix: InputSignal<string> = input.required<string>();

    /**
     * What the E-Bilanz needs, whose positions show in red, and those above them.
     */
    readonly findings: InputSignal<EBilanzFindingModel[]> = input<EBilanzFindingModel[]>([]);

    /**
     * The element a finding links to once the user chose it, whose row shows then, or undefined.
     */
    readonly revealed: InputSignal<EBilanzFindingTarget | undefined> = input<EBilanzFindingTarget>();

    /**
     * The tab that shows, the balance sheet at first.
     */
    readonly tab: ModelSignal<EBilanzContentTab> = model<EBilanzContentTab>('balanceSheet');

    /**
     * The texts of the content.
     */
    protected readonly labels: EBilanzReviewLabels = this.config.labels.review;

    /**
     * The route of the register of the fixed assets, which the statement of changes in fixed assets links to.
     */
    protected readonly fixedAssetsLink: BookkeepingLink | undefined = this.config.fixedAssetsLink;

    /**
     * The version of its taxonomy, which balance sheet it states, and its company with its tax number.
     */
    protected readonly facts: Signal<DataListItem[]> = computed(() => {
        const content: EBilanzContentModel = this.content();
        const accountingStandard: string = EBilanzViewUtilities.isAccountingStandard(content.accountingStandard)
            ? this.config.labels.common.accountingStandards[content.accountingStandard]
            : content.accountingStandard;
        return [
            { label: this.labels.taxonomyVersion, value: content.taxonomyVersion },
            { label: this.labels.accountingStandard, value: accountingStandard },
            { label: this.labels.company, value: content.company.name },
            { label: this.labels.taxNumber, value: content.company.taxNumber }
        ];
    });

    /**
     * The statements with their positions, in the order of the taxonomy.
     */
    private readonly statements: Signal<EBilanzStatementView[]> = computed(() => {
        const positions: EBilanzPositionModel[] = this.content().positions;
        const parents: Map<string, string | null> = new Map(positions.map(position => [position.name, position.parent]));
        const sums: Set<string> = new Set(positions.map(position => position.parent ?? ''));
        const needsChange: Set<string> = this.resolveNeedsChange(parents);
        const statements: EBilanzStatementView[] = [];
        for (const position of positions) {
            let statement: EBilanzStatementView | undefined = statements.find(candidate => candidate.name === position.statement);
            if (statement == undefined) {
                statement = {
                    name: position.statement,
                    label: this.labels.statements[position.statement] ?? position.statement,
                    positions: []
                };
                statements.push(statement);
            }
            statement.positions.push(this.toPositionView(position, sums.has(position.name), needsChange.has(position.name)));
        }
        return statements;
    });

    /**
     * The tabs of the statements: the balance sheet, and the income statement with every other statement, like the
     * appropriation of profits. Each is called by the label of its statement.
     */
    protected readonly statementTabs: Signal<EBilanzStatementTabView[]> = computed(() => {
        const statements: EBilanzStatementView[] = this.statements();
        return [
            {
                value: 'balanceSheet',
                label: this.labels.statements['balanceSheet'] ?? 'balanceSheet',
                statements: statements.filter(statement => statement.name === 'balanceSheet')
            },
            {
                value: 'incomeStatement',
                label: this.labels.statements['incomeStatement'] ?? 'incomeStatement',
                statements: statements.filter(statement => statement.name !== 'balanceSheet')
            }
        ];
    });

    /**
     * The columns of the statement of changes in fixed assets, those of its first row, as every row has the same.
     */
    protected readonly fixedAssetColumns: Signal<EBilanzFixedAssetValueModel[]> = computed(() => {
        return this.content().fixedAssets[0]?.values ?? [];
    });

    /**
     * Whether the E-Bilanz states the commercial balance sheet with its Überleitungsrechnung, whose statement of changes
     * in fixed assets states the values of the commercial balance sheet, what the Überleitungsrechnung changes of them
     * and the values of the tax balance sheet they add up to.
     */
    protected readonly commercial: Signal<boolean> = computed(
        () => this.content().accountingStandard === EBilanzAccountingStandard.COMMERCIAL
    );

    /**
     * Which values of the statement of changes in fixed assets of a commercial balance sheet show, those a finding
     * chosen links to.
     */
    // a finding links to a row of the values of the commercial balance sheet, or of those its target names, which need
    // to show then
    protected readonly fixedAssetValues: WritableSignal<EBilanzFixedAssetValues> = linkedSignal<
        EBilanzFindingTarget | undefined,
        EBilanzFixedAssetValues
    >({
        source: this.revealed,
        computation: target => target?.values ?? 'commercial'
    });

    /**
     * The rows of the statement of changes in fixed assets with the values of the balance sheet of the books, in the
     * order of the taxonomy.
     */
    protected readonly fixedAssets: Signal<EBilanzFixedAssetView[]> = computed(() => this.resolveFixedAssetViews('commercial'));

    /**
     * The rows with what the Überleitungsrechnung changes of the values of the commercial balance sheet, NIL for a row
     * it does not change.
     */
    protected readonly fixedAssetReconciliation: Signal<EBilanzFixedAssetView[]> = computed(
        () => this.resolveFixedAssetViews('reconciliation')
    );

    /**
     * The rows with the values of the tax balance sheet: those of the commercial balance sheet with what the
     * Überleitungsrechnung changes of them.
     */
    protected readonly fixedAssetTaxValues: Signal<EBilanzFixedAssetView[]> = computed(() => this.resolveFixedAssetViews('tax'));

    /**
     * Shows a tab, which ui-tabs names by its value.
     * @param tab - The value of the tab, one of the tabs of the content.
     */
    protected selectTab(tab: string | undefined): void {
        if (tab === 'balanceSheet' || tab === 'incomeStatement' || tab === 'fixedAssets') {
            this.tab.set(tab);
        }
    }

    /**
     * Shows values of the statement of changes in fixed assets of a commercial balance sheet, which ui-tabs names by
     * their value.
     * @param values - The value of the tab, one of the values.
     */
    protected selectFixedAssetValues(values: string | undefined): void {
        if (values === 'commercial' || values === 'reconciliation' || values === 'tax') {
            this.fixedAssetValues.set(values);
        }
    }

    private resolveFixedAssetViews(values: EBilanzFixedAssetValues): EBilanzFixedAssetView[] {
        const rows: EBilanzFixedAssetModel[] = this.content().fixedAssets;
        const parents: Map<string, string | null> = new Map(rows.map(row => [row.position, row.parent]));
        const sums: Set<string> = new Set(rows.map(row => row.parent ?? ''));
        const needsChange: Set<string> = this.resolveNeedsChange(parents);
        const fractionDigits: number = BookkeepingAmountUtilities.resolveFractionDigits(this.format());
        return rows.map(row => {
            const id: string = EBilanzViewUtilities.getTargetId(this.idPrefix(), 'fixed-asset', row.position);
            return {
                position: row.position,
                // a finding links to the row of the values of the commercial balance sheet, and an id is unique on the page
                id: values === 'commercial' ? id : `${id}-${values}`,
                label: row.label,
                needsChange: needsChange.has(row.position),
                labelClasses: this.resolveLabelClasses(
                    EBilanzViewUtilities.resolveDepth(row.position, parents),
                    sums.has(row.position) ? 'sum' : 'position'
                ),
                values: this.fixedAssetColumns().map(({ column }) => {
                    const amount: string | undefined = this.resolveFixedAssetAmount(row, column, values, fractionDigits);
                    return { column, amount: amount == undefined ? NIL_MARK : this.formatAmount(amount), nil: amount == undefined };
                })
            };
        });
    }

    // the values of the tax balance sheet are those of the commercial one with the differences, NIL where both are, as
    // the E-Bilanz states them
    private resolveFixedAssetAmount(
        row: EBilanzFixedAssetModel,
        column: string,
        values: EBilanzFixedAssetValues,
        fractionDigits: number
    ): string | undefined {
        const of: (from: EBilanzFixedAssetValueModel[] | undefined) => string | undefined
            = from => from?.find(value => value.column === column)?.amount ?? undefined;
        switch (values) {
            case 'commercial': {
                return of(row.values);
            }
            case 'reconciliation': {
                return of(row.differences);
            }
            case 'tax': {
                const amounts: string[] = [of(row.values), of(row.differences)].filter((amount): amount is string => amount != undefined);
                return amounts.length ? BookkeepingAmountUtilities.resolveSum(amounts, fractionDigits) : undefined;
            }
        }
    }

    private toPositionView(position: EBilanzPositionModel, isSum: boolean, needsChange: boolean): EBilanzPositionView {
        return {
            name: position.name,
            parent: position.parent,
            id: EBilanzViewUtilities.getTargetId(this.idPrefix(), 'position', position.name),
            label: position.label,
            // the table indents it by its depth
            labelClasses: WEIGHT_CLASSES[isSum ? 'sum' : 'position'],
            amount: position.amount == undefined ? NIL_MARK : this.formatAmount(position.amount),
            nil: position.amount == undefined,
            needsChange,
            // what is NIL or 0 is rarely what the user looks for, unless something below it needs a change
            expandedByDefault: needsChange || (position.amount != undefined && Number(position.amount) !== 0),
            accounts: position.accounts.map((account): EBilanzAccountView => ({
                label: BookkeepingAccountUtilities.getLabel(account),
                labelClasses: WEIGHT_CLASSES.account,
                balance: this.formatAmount(account.balance)
            }))
        };
    }

    // the positions the findings are about, and every position above one, so a hidden one shows from the top
    private resolveNeedsChange(parents: Map<string, string | null>): Set<string> {
        const res: Set<string> = new Set();
        for (const finding of this.findings()) {
            let name: string | null | undefined = finding.position;
            while (name != undefined && parents.has(name) && !res.has(name)) {
                res.add(name);
                name = parents.get(name);
            }
        }
        return res;
    }

    private resolveLabelClasses(depth: number, weight: keyof typeof WEIGHT_CLASSES): string {
        return `${DEPTH_CLASSES[Math.min(depth, DEPTH_CLASSES.length - 1)] ?? ''} ${WEIGHT_CLASSES[weight]}`;
    }

    private formatAmount(amount: string): string {
        return BookkeepingAmountUtilities.format(amount, this.format());
    }
}