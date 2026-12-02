import { Component, computed, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { BankAccountsLabels, BankIbanUtilities, BankViewDirective } from '@service-soft/ngx-bank/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputValidation } from '@service-soft/ui/input';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { LoadingDirective } from '@service-soft/ui/loading';
import { LocalTableColumn, LocalTableComponent } from '@service-soft/ui/local-table';
import { BankAccountModel } from 'zibri-contract';

/**
 * The bank accounts of the api of provideBankConfig: `<ngx-bank-accounts />`. A table lists them by name, with their
 * IBAN in groups of four, and a form adds one. The browser checks the IBAN for a typing error before the account is
 * sent, and the api stores it in capitals and without spaces. A statement is imported into the account of its IBAN, so
 * an account is added before its first statement.
 */
@Component({
    selector: 'ngx-bank-accounts',
    templateUrl: './bank-accounts.component.html',
    imports: [
        ButtonComponent,
        CalloutComponent,
        FormComponent,
        HeadingComponent,
        InputStringComponent,
        LoadingDirective,
        LocalTableComponent
    ],
    host: { class: 'block' }
})
export class BankAccountsComponent extends BankViewDirective {
    /**
     * The texts of the accounts.
     */
    protected readonly labels: BankAccountsLabels = this.config.labels.accounts;

    /**
     * The level of the heading of the form.
     */
    protected readonly headingLevel: HeadingLevel = this.config.headingLevel;

    private readonly accounts: ResourceRef<BankAccountModel[] | undefined> = resource({
        params: () => this.bankService.revision(),
        loader: async () => await this.bankService.resolveAccounts()
    });

    /**
     * Whether the accounts are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.accounts.isLoading());

    /**
     * Whether the accounts couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.accounts.error() != undefined);

    /**
     * The accounts, by name.
     */
    protected readonly rows: Signal<BankAccountModel[]> = computed(() => this.accounts.hasValue() ? this.accounts.value() ?? [] : []);

    /**
     * The columns of the table.
     */
    protected readonly columns: LocalTableColumn<BankAccountModel>[] = [
        { key: 'name', label: this.commonLabels.name, value: account => account.name, sortable: true },
        { key: 'iban', label: this.commonLabels.iban, value: account => this.formatIban(account.iban) },
        { key: 'currency', label: this.commonLabels.currency, value: account => account.currency }
    ];

    /**
     * The IBAN of the account to add, as the user types it.
     */
    protected readonly iban: WritableSignal<string> = signal('');

    /**
     * The name of the account to add.
     */
    protected readonly name: WritableSignal<string> = signal('');

    /**
     * The currency of the account to add, the one of the config at first.
     */
    protected readonly currency: WritableSignal<string> = signal(this.config.defaultCurrency);

    /**
     * Whether the account is being sent.
     */
    protected readonly adding: WritableSignal<boolean> = signal(false);

    /**
     * Why the api refused the account, its paragraphs one per line, or undefined while it refused none.
     */
    protected readonly addError: WritableSignal<string | undefined> = signal(undefined);

    /**
     * What the view last said about an account it added, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    /**
     * Refuses an IBAN whose check digits are wrong, which the browser then doesn't submit. An empty one is left to the
     * required of the input.
     * @param iban - The IBAN as typed.
     * @returns The error, or undefined for a valid IBAN.
     */
    protected readonly ibanValidation: InputValidation<string> = iban => {
        return iban.trim() === '' || BankIbanUtilities.isValid(iban) ? undefined : this.labels.invalidIban;
    };

    /**
     * Gets the key of a row of the table.
     * @param account - The account of the row.
     * @returns Its id.
     */
    protected readonly getRowKey: (account: BankAccountModel) => string = account => account.id;

    /**
     * Adds the account, which the form only submits with a valid IBAN, a name and a currency, and says so once it is
     * added. The table loads again with it.
     */
    protected async add(): Promise<void> {
        this.adding.set(true);
        this.addError.set(undefined);
        this.announcement.set('');
        try {
            const added: BankAccountModel = await this.bankService.createAccount({
                iban: BankIbanUtilities.normalize(this.iban()),
                name: this.name().trim(),
                currency: this.currency().trim()
                    .toUpperCase()
            });
            this.iban.set('');
            this.name.set('');
            this.currency.set(this.config.defaultCurrency);
            this.announcement.set(this.labels.added(added.name));
        }
        catch (error) {
            this.addError.set(this.resolveErrorMessage(error));
        }
        finally {
            this.adding.set(false);
        }
    }
}