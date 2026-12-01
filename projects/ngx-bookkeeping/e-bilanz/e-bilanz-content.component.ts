import { Component, computed, inject, input, InputSignal, model, ModelSignal, Signal } from '@angular/core';
import { BookkeepingAmountUtilities, E_BILANZ_CONFIG, EBilanzConfig, EBilanzReviewLabels } from '@service-soft/ngx-bookkeeping/api';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { TabComponent, TabsComponent } from '@service-soft/ui/tabs';
import { EBilanzContentModel, EBilanzFixedAssetModel, EBilanzFixedAssetValueModel, EBilanzPositionModel } from 'zibri-contract';

import { EBilanzAccountView } from './e-bilanz-account-view.model';
import { EBilanzContentTab } from './e-bilanz-content-tab.type';
import { EBilanzFixedAssetView } from './e-bilanz-fixed-asset-view.model';
import { EBilanzFixedAssetsTableComponent } from './e-bilanz-fixed-assets-table.component';
import { EBilanzPositionView } from './e-bilanz-position-view.model';
import { EBilanzStatementTabView } from './e-bilanz-statement-tab-view.model';
import { EBilanzStatementTableComponent } from './e-bilanz-statement-table.component';
import { EBilanzStatementView } from './e-bilanz-statement-view.model';
import { EBilanzViewUtilities } from './e-bilanz-view.utilities';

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
    imports: [DataListComponent, EBilanzFixedAssetsTableComponent, EBilanzStatementTableComponent, TabComponent, TabsComponent],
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
     * The tab that shows, the balance sheet at first.
     */
    readonly tab: ModelSignal<EBilanzContentTab> = model<EBilanzContentTab>('balanceSheet');

    /**
     * The texts of the content.
     */
    protected readonly labels: EBilanzReviewLabels = this.config.labels.review;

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
            const depth: number = EBilanzViewUtilities.resolveDepth(position.name, parents);
            statement.positions.push(this.toPositionView(position, depth, sums.has(position.name)));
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
     * The rows of the statement of changes in fixed assets, in the order of the taxonomy.
     */
    protected readonly fixedAssets: Signal<EBilanzFixedAssetView[]> = computed(() => {
        const rows: EBilanzFixedAssetModel[] = this.content().fixedAssets;
        const parents: Map<string, string | null> = new Map(rows.map(row => [row.position, row.parent]));
        const sums: Set<string> = new Set(rows.map(row => row.parent ?? ''));
        return rows.map(row => ({
            position: row.position,
            id: EBilanzViewUtilities.getTargetId(this.idPrefix(), 'fixed-asset', row.position),
            label: row.label,
            labelClasses: this.resolveLabelClasses(
                EBilanzViewUtilities.resolveDepth(row.position, parents),
                sums.has(row.position) ? 'sum' : 'position'
            ),
            values: this.fixedAssetColumns().map(({ column }) => {
                const amount: string | null | undefined = row.values.find(value => value.column === column)?.amount;
                return { column, amount: amount == undefined ? this.labels.nil : this.formatAmount(amount), nil: amount == undefined };
            })
        }));
    });

    /**
     * Shows a tab, which ui-tabs names by its value.
     * @param tab - The value of the tab, one of the tabs of the content.
     */
    protected selectTab(tab: string | undefined): void {
        if (tab === 'balanceSheet' || tab === 'incomeStatement' || tab === 'fixedAssets') {
            this.tab.set(tab);
        }
    }

    private toPositionView(position: EBilanzPositionModel, depth: number, isSum: boolean): EBilanzPositionView {
        return {
            name: position.name,
            id: EBilanzViewUtilities.getTargetId(this.idPrefix(), 'position', position.name),
            label: position.label,
            labelClasses: this.resolveLabelClasses(depth, isSum ? 'sum' : 'position'),
            amount: position.amount == undefined ? this.labels.nil : this.formatAmount(position.amount),
            nil: position.amount == undefined,
            accounts: position.accounts.map((account): EBilanzAccountView => ({
                label: `${account.number} ${account.name}`,
                labelClasses: this.resolveLabelClasses(depth + 1, 'account'),
                balance: this.formatAmount(account.balance)
            }))
        };
    }

    private resolveLabelClasses(depth: number, weight: keyof typeof WEIGHT_CLASSES): string {
        return `${DEPTH_CLASSES[Math.min(depth, DEPTH_CLASSES.length - 1)] ?? ''} ${WEIGHT_CLASSES[weight]}`;
    }

    private formatAmount(amount: string): string {
        return BookkeepingAmountUtilities.format(amount, this.format());
    }
}