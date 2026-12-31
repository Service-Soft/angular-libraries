import { Component, computed, inject, Injector, input, InputSignal, output, OutputEmitterRef, resource, ResourceRef, Signal, viewChild } from '@angular/core';
import { BookkeepingAccountUtilities, BookkeepingAmountUtilities, BookkeepingService, E_BILANZ_CONFIG, EBilanzAccountMappingsLabels } from '@service-soft/ngx-bookkeeping/api';
import { EntityDialogService } from '@service-soft/ngx-entity/dialog';
import { EntityTableColumnInput, EntityTableComponent } from '@service-soft/ngx-entity/table';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { HeadingComponent, HeadingLevel, HeadingUtilities } from '@service-soft/ui/heading';
import { BookkeepingAccountModel, BookkeepingTrialBalanceModel, EBilanzFindingModel } from 'zibri-contract';

import { EBilanzAccountMapping } from './e-bilanz-account-mapping.entity';
import { EBilanzAccountMappingService } from './e-bilanz-account-mapping.service';
import { EBilanzUnmappedAccountView } from './e-bilanz-unmapped-account-view.model';
import { EBilanzUnmappedAccountsComponent } from './e-bilanz-unmapped-accounts.component';
import { EBilanzViewUtilities } from './e-bilanz-view.utilities';

/**
 * The accounts mapped to a position of the taxonomy of their own, and the accounts the findings say need a position,
 * each with its balance at the end of the fiscal year. With `canManage` the user maps an account, also one a finding
 * names, changes a mapping or deletes it in dialogs of ngx-entity, which the E-Bilanz then states when it is previewed
 * again. Only used by the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-account-mappings',
    templateUrl: './e-bilanz-account-mappings.component.html',
    imports: [EBilanzUnmappedAccountsComponent, EmptyStateComponent, EntityTableComponent, HeadingComponent],
    // here rather than in the root, so it reads with the services of the configs of where it is used.
    providers: [EBilanzAccountMappingService],
    host: { class: 'grid gap-3' }
})
export class EBilanzAccountMappingsComponent {
    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly dialogs: EntityDialogService = inject(EntityDialogService);

    private readonly injector: Injector = inject(Injector);

    private readonly table: Signal<EntityTableComponent<EBilanzAccountMapping>>
        = viewChild.required<EntityTableComponent<EBilanzAccountMapping>>('table');

    /**
     * The accounts of the books.
     */
    readonly accounts: InputSignal<BookkeepingAccountModel[]> = input.required<BookkeepingAccountModel[]>();

    /**
     * What the E-Bilanz needs, which names the accounts without a position by their number.
     */
    readonly findings: InputSignal<EBilanzFindingModel[]> = input.required<EBilanzFindingModel[]>();

    /**
     * The id of the fiscal year, whose balances the accounts show, or undefined for none.
     */
    readonly fiscalYearId: InputSignal<string | undefined> = input.required<string | undefined>();

    /**
     * Whether the user may map accounts.
     */
    readonly canManage: InputSignal<boolean> = input.required<boolean>();

    /**
     * How amounts are written.
     */
    readonly format: InputSignal<Intl.NumberFormat> = input.required<Intl.NumberFormat>();

    /**
     * The level of its heading.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * What the ids of the E-Bilanz start with, unique on the page.
     */
    readonly idPrefix: InputSignal<string> = input.required<string>();

    /**
     * Emits once a mapping changed, after which the E-Bilanz is loaded again.
     */
    readonly changed: OutputEmitterRef<void> = output<void>();

    /**
     * The texts of the account mappings.
     */
    protected readonly labels: EBilanzAccountMappingsLabels = inject(E_BILANZ_CONFIG).labels.accountMappings;

    /**
     * The mappings, for the table.
     */
    protected readonly service: EBilanzAccountMappingService = inject(EBilanzAccountMappingService);

    /**
     * The columns of the table: the account, and its positions.
     */
    protected readonly columns: EntityTableColumnInput<EBilanzAccountMapping>[] = [
        { key: 'accountId', value: mapping => this.service.getLabel(mapping) },
        'position',
        'creditPosition'
    ];

    /**
     * The level of the heading of the accounts that need a position.
     */
    protected readonly subLevel: Signal<HeadingLevel> = computed(() => HeadingUtilities.resolveSubLevel(this.headingLevel()));

    // the findings about an account, by the account they name.
    private readonly accountFindings: Signal<[BookkeepingAccountModel, EBilanzFindingModel][]> = computed(() => {
        const byNumber: Map<string, BookkeepingAccountModel> = new Map(this.accounts().map(account => [account.number, account]));
        return this.findings().flatMap((finding): [BookkeepingAccountModel, EBilanzFindingModel][] => {
            const account: BookkeepingAccountModel | undefined = byNumber.get(finding.position ?? '');
            return account == undefined ? [] : [[account, finding]];
        });
    });

    // only loaded while a finding names an account, whose balance it shows
    private readonly trialBalance: ResourceRef<BookkeepingTrialBalanceModel | undefined> = resource({
        params: () => this.accountFindings().length ? this.fiscalYearId() : undefined,
        loader: async ({ params }) => await this.bookkeepingService.resolveTrialBalance(params, undefined)
    });

    /**
     * The accounts the findings say need a position.
     */
    protected readonly unmappedAccounts: Signal<EBilanzUnmappedAccountView[]> = computed(() => {
        const trialBalance: BookkeepingTrialBalanceModel | undefined = this.trialBalance.hasValue() ? this.trialBalance.value() : undefined;
        return this.accountFindings().map(([account, finding]) => {
            const balance: string | undefined = trialBalance?.rows.find(row => row.account.id === account.id)?.balance;
            const label: string = BookkeepingAccountUtilities.getLabel(account);
            return {
                accountId: account.id,
                id: EBilanzViewUtilities.getTargetId(this.idPrefix(), 'account', account.number),
                label,
                balance: balance == undefined ? '' : BookkeepingAmountUtilities.format(balance, this.format()),
                message: finding.message,
                mapLabel: this.labels.mapOf(label)
            };
        });
    });

    /**
     * Resolves the heading of the dialog that edits a mapping.
     * @param mapping - The mapping.
     * @returns The heading, with the account.
     */
    protected readonly editTitle: (mapping: EBilanzAccountMapping) => string
        = mapping => this.labels.editOf(this.service.getLabel(mapping));

    /**
     * Resolves the question before a mapping is deleted.
     * @param mapping - The mapping.
     * @returns The question, with the account.
     */
    protected readonly deleteTitle: (mapping: EBilanzAccountMapping) => string
        = mapping => this.labels.deleteTitle(this.service.getLabel(mapping));

    /**
     * Maps an account a finding names in the dialog that maps one, and loads the mappings and the E-Bilanz again once
     * it is mapped.
     * @param accountId - The id of the account.
     */
    protected async map(accountId: string): Promise<void> {
        const mapping: EBilanzAccountMapping | undefined = await this.dialogs.create(this.service, {
            values: { accountId },
            title: this.labels.mapAccountTitle,
            injector: this.injector
        });
        if (mapping != undefined) {
            this.table().reload();
            this.changed.emit();
        }
    }
}