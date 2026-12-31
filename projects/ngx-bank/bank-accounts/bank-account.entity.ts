import { inject, LOCALE_ID } from '@angular/core';
import { BANK_CONFIG, BankIbanUtilities } from '@service-soft/ngx-bank/api';
import { Property, StringOption } from '@service-soft/ngx-entity/entity';
import { BankAccountModel } from 'zibri-contract';

/**
 * A bank account of the tenant, as the form that adds one and the table of the accounts show it. Its texts are the ones
 * of provideBankConfig, and a new one starts with its defaultCurrency.
 */
export class BankAccount implements Pick<BankAccountModel, 'id' | 'iban' | 'name' | 'currency' | 'closedAt'> {
    /**
     * The id the api gave the account.
     */
    @Property.string({ displayName: 'Id', format: 'uuid', omitForCreate: true, readonly: true, display: false })
    id!: string;

    /**
     * The IBAN, which the browser checks for a typing error, its form and its check digits (ISO 13616). The api stores
     * it in capitals and without spaces.
     */
    @Property.string({
        displayName: () => inject(BANK_CONFIG).labels.common.iban,
        description: () => inject(BANK_CONFIG).labels.accounts.ibanHint,
        autocomplete: 'off',
        validate: iban => BankIbanUtilities.isValid(iban) ? undefined : inject(BANK_CONFIG).labels.accounts.invalidIban,
        // its statements are of it
        readonly: account => account.id != undefined,
        defaultWidths: [12, 12, 12]
    })
    iban!: string;

    /**
     * What the tenant calls the account, like 'Business account'.
     */
    @Property.string({
        displayName: () => inject(BANK_CONFIG).labels.common.name,
        description: () => inject(BANK_CONFIG).labels.accounts.nameHint
    })
    name!: string;

    /**
     * The ISO 4217 code of its currency, which the user finds by its code or its name in the language of the app.
     */
    @Property.string({
        displayName: () => inject(BANK_CONFIG).labels.common.currency,
        description: () => inject(BANK_CONFIG).labels.accounts.currencyHint,
        displayStyle: 'autocomplete',
        restrictToOptions: true,
        // the codes the browser knows, which a loader gets as it injects the language of the app
        loadOptions: () => Promise.resolve(resolveCurrencyOptions(inject(LOCALE_ID))),
        default: () => inject(BANK_CONFIG).defaultCurrency,
        // its statements are in it
        readonly: account => account.id != undefined
    })
    currency!: string;

    /**
     * When the account was closed, as it isn't used anymore, or null while it is, which the dialog that changes it
     * sets. Its statements stay, and the views tell the accounts apart only while more than one is in use.
     */
    @Property.date({
        displayName: () => inject(BANK_CONFIG).labels.accounts.closedAt,
        description: () => inject(BANK_CONFIG).labels.accounts.closedAtHint,
        required: false,
        omitForCreate: true
    })
    closedAt!: Date | null;
}

/**
 * Resolves every ISO 4217 code the browser knows, with its name in the language of the app.
 * @param locale - The language of the app.
 * @returns The options of the currency.
 */
function resolveCurrencyOptions(locale: string): StringOption[] {
    const names: Intl.DisplayNames = new Intl.DisplayNames(locale, { type: 'currency' });
    return Intl.supportedValuesOf('currency').map(code => ({ label: `${code} – ${names.of(code) ?? code}`, value: code }));
}