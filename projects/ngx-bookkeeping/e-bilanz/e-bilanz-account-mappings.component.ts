import { HttpErrorResponse } from '@angular/common/http';
import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, InputSignal, output, OutputEmitterRef, resource, ResourceRef, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG,
    BookkeepingAmountUtilities,
    BookkeepingCommonLabels,
    BookkeepingService,
    E_BILANZ_CONFIG,
    EBilanzAccountMappingsLabels,
    EBilanzService } from '@service-soft/ngx-bookkeeping/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { BookkeepingAccountModel, BookkeepingTrialBalanceModel, EBilanzAccountMappingModel, EBilanzFindingModel } from 'zibri-contract';

import { EBilanzMappingView } from './e-bilanz-mapping-view.model';
import { EBilanzMappingsTableComponent } from './e-bilanz-mappings-table.component';
import { EBilanzUnmappedAccountView } from './e-bilanz-unmapped-account-view.model';
import { EBilanzUnmappedAccountsComponent } from './e-bilanz-unmapped-accounts.component';
import { EBilanzViewUtilities } from './e-bilanz-view.utilities';

// the form is headed one level below the mappings, and a heading of level 6 has no level below.
const SUB_LEVELS: Record<HeadingLevel, HeadingLevel> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 6 };

/**
 * The accounts mapped to a position of the taxonomy of their own, and the accounts the findings say need a position,
 * each with its balance at the end of the fiscal year. With `canManage` the user maps an account, changes a mapping or
 * removes it, which the E-Bilanz then states when it is previewed again. Only used by the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-account-mappings',
    templateUrl: './e-bilanz-account-mappings.component.html',
    imports: [
        ButtonComponent,
        CalloutComponent,
        EBilanzMappingsTableComponent,
        EBilanzUnmappedAccountsComponent,
        FormComponent,
        HeadingComponent,
        InputSelectComponent,
        InputStringComponent
    ],
    host: { class: 'grid gap-3' }
})
export class EBilanzAccountMappingsComponent {
    private readonly eBilanzService: EBilanzService = inject(EBilanzService);

    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly injector: Injector = inject(Injector);

    private readonly message: Signal<ElementRef<HTMLElement> | undefined> = viewChild<ElementRef<HTMLElement>>('message');

    private readonly form: Signal<ElementRef<HTMLElement> | undefined> = viewChild('form', { read: ElementRef });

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
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = inject(BOOKKEEPING_CONFIG).labels.common;

    /**
     * The level of the heading of the form.
     */
    protected readonly subLevel: Signal<HeadingLevel> = computed(() => SUB_LEVELS[this.headingLevel()]);

    private readonly mappings: ResourceRef<EBilanzAccountMappingModel[] | undefined> = resource({
        loader: async () => await this.eBilanzService.resolveAccountMappings()
    });

    /**
     * Whether the mappings couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.mappings.error() != undefined);

    private readonly accountsById: Signal<Map<string, BookkeepingAccountModel>> = computed(() => {
        return new Map(this.accounts().map(account => [account.id, account]));
    });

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
            const label: string = this.getAccountLabel(account);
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
     * The accounts mapped to a position of their own, by number.
     */
    protected readonly mappingViews: Signal<EBilanzMappingView[]> = computed(() => {
        const mappings: EBilanzAccountMappingModel[] = this.mappings.hasValue() ? this.mappings.value() ?? [] : [];
        return mappings
            .map(mapping => {
                const account: BookkeepingAccountModel | undefined = this.accountsById().get(mapping.accountId);
                const label: string = account == undefined ? mapping.accountId : this.getAccountLabel(account);
                return {
                    mapping,
                    account: label,
                    creditPosition: mapping.creditPosition ?? '',
                    editLabel: this.labels.editOf(label),
                    removeLabel: this.labels.removeOf(label)
                };
            })
            .sort((a, b) => a.account.localeCompare(b.account));
    });

    /**
     * The open accounts to map.
     */
    protected readonly accountOptions: Signal<InputOption<string>[]> = computed(() => this.accounts()
        .filter(account => account.closedAt == undefined)
        .map(account => ({ label: this.getAccountLabel(account), value: account.id })));

    /**
     * The account to map.
     */
    protected readonly accountId: WritableSignal<string | undefined> = signal(undefined);

    /**
     * The element name of the position it reports as.
     */
    protected readonly position: WritableSignal<string> = signal('');

    /**
     * The element name of the position of a credit balance, empty for the position.
     */
    protected readonly creditPosition: WritableSignal<string> = signal('');

    /**
     * Whether a mapping is being saved or removed.
     */
    protected readonly sending: WritableSignal<boolean> = signal(false);

    /**
     * What the view last said about a mapping, or an empty string.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    /**
     * Why the api refused a mapping, or undefined while it refused none.
     */
    protected readonly error: WritableSignal<string | undefined> = signal(undefined);

    /**
     * Fills the form with an account to map, and moves the focus to its position.
     * @param accountId - The id of the account.
     * @param mapping - Its mapping, to change it, or undefined for an account without one.
     */
    protected edit(accountId: string, mapping: EBilanzAccountMappingModel | undefined): void {
        this.accountId.set(accountId);
        this.position.set(mapping?.position ?? '');
        this.creditPosition.set(mapping?.creditPosition ?? '');
        afterNextRender(
            () => this.form()?.nativeElement.querySelector<HTMLInputElement>('input[name="position"]')?.focus(),
            { injector: this.injector }
        );
    }

    /**
     * Maps the account of the form, which it only submits with an account and a position.
     */
    protected async save(): Promise<void> {
        const accountId: string | undefined = this.accountId();
        if (accountId == undefined) {
            return;
        }
        const creditPosition: string = this.creditPosition().trim();
        await this.send(this.labels.mapped(this.resolveAccountLabel(accountId)), async () => {
            await this.eBilanzService.updateAccountMapping(accountId, {
                position: this.position().trim(),
                // eslint-disable-next-line unicorn/no-null -- the api takes null for the position of a credit balance it doesn't have
                creditPosition: creditPosition === '' ? null : creditPosition
            });
            this.accountId.set(undefined);
            this.position.set('');
            this.creditPosition.set('');
        });
    }

    /**
     * Removes the mapping of an account, which then reports by its statement position again.
     * @param mapping - The mapping.
     */
    protected async remove(mapping: EBilanzAccountMappingModel): Promise<void> {
        await this.send(this.labels.removed(this.resolveAccountLabel(mapping.accountId)), async () => {
            await this.eBilanzService.deleteAccountMapping(mapping.accountId);
        });
    }

    private async send(announcement: string, request: () => Promise<void>): Promise<void> {
        this.sending.set(true);
        this.announcement.set('');
        this.error.set(undefined);
        try {
            await request();
            this.mappings.reload();
            this.announcement.set(announcement);
            this.changed.emit();
            // the button that had the focus can be gone with its mapping, and the message says what happened.
            afterNextRender(() => this.message()?.nativeElement.focus(), { injector: this.injector });
        }
        catch (error) {
            // a refusal of the api is the answer, like for an account the books don't have. Anything else is a mistake,
            // which goes on to the error handler.
            if (!(error instanceof HttpErrorResponse)) {
                throw error;
            }
            this.error.set(ErrorResponseUtilities.findMessage(error) ?? this.commonLabels.requestFailed);
        }
        finally {
            this.sending.set(false);
        }
    }

    private resolveAccountLabel(accountId: string): string {
        const account: BookkeepingAccountModel | undefined = this.accountsById().get(accountId);
        return account == undefined ? accountId : this.getAccountLabel(account);
    }

    private getAccountLabel(account: BookkeepingAccountModel): string {
        return `${account.number} ${account.name}`;
    }
}