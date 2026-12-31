import { HttpErrorResponse } from '@angular/common/http';
import { Directive, inject, linkedSignal, LOCALE_ID, ResourceRef, Signal } from '@angular/core';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { HeadingLevel } from '@service-soft/ui/heading';
import { BankAccountModel } from 'zibri-contract';

import { BankAmountUtilities } from './bank-amount.utilities';
import { BankCommonLabels } from './bank-common-labels.model';
import { BankConfig } from './bank-config.model';
import { BANK_CONFIG } from './bank-config.provider';
import { BankDayUtilities } from './bank-day.utilities';
import { BankIbanUtilities } from './bank-iban.utilities';
import { BankService } from './bank.service';

// the sections of a view are headed one level below it, and a heading of level 6 has no level below.
const SECTION_LEVELS: Record<HeadingLevel, HeadingLevel> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 6 };

/**
 * What the views of the bank share: the config, the service, and writing amounts, days and IBANs, each amount in the
 * language of the app with the currency it is in. The accounts, the upload, the statements, the transactions and the
 * matching extend it.
 */
@Directive()
export abstract class BankViewDirective {
    /**
     * The config of the bank.
     */
    protected readonly config: BankConfig = inject(BANK_CONFIG);

    /**
     * Sends the requests of the bank.
     */
    protected readonly bankService: BankService = inject(BankService);

    /**
     * The language of the app, which amounts and days are written in.
     */
    protected readonly locale: string = inject(LOCALE_ID);

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BankCommonLabels = this.config.labels.common;

    // a format per currency, as a table formats every row with the same few.
    private readonly formats: Map<string, Intl.NumberFormat> = new Map();

    /**
     * Formats an amount of the api in its currency.
     * @param amount - The decimal string, like '-9.9'.
     * @param currency - The currency of the account, like 'EUR'.
     * @returns The amount as it shows, like '-€9.90'.
     */
    protected formatAmount(amount: string, currency: string): string {
        let format: Intl.NumberFormat | undefined = this.formats.get(currency);
        if (format == undefined) {
            format = BankAmountUtilities.resolveFormat(currency, this.locale);
            this.formats.set(currency, format);
        }
        return BankAmountUtilities.format(amount, format);
    }

    /**
     * Formats the day a transaction was booked on, in the date format of the config.
     * @param day - The day, at midnight UTC.
     * @returns The day as it shows.
     */
    protected formatDay(day: Date): string {
        return BankDayUtilities.format(day, this.config.dateFormat, this.locale);
    }

    /**
     * Formats a moment, like when a statement was imported, as its day in the time zone of the browser.
     * @param date - The moment.
     * @returns The day as it shows.
     */
    protected formatDate(date: Date): string {
        return new Intl.DateTimeFormat(this.locale, this.config.dateFormat).format(date);
    }

    /**
     * Formats the period of a statement, from its first to its last day in the time zone of the browser.
     * @param start - The start of the period.
     * @param end - The end of the period.
     * @returns The period as it shows, like '11/01/2026 – 11/30/2026' in 'en-US'.
     */
    protected formatPeriod(start: Date, end: Date): string {
        return `${this.formatDate(start)} – ${this.formatDate(end)}`;
    }

    /**
     * Formats an IBAN in groups of four.
     * @param iban - The IBAN, as the api stores it.
     * @returns The IBAN as it shows.
     */
    protected formatIban(iban: string): string {
        return BankIbanUtilities.format(iban);
    }

    /**
     * Resolves whether the tenant has a bank account: undefined until the accounts loaded first, and the answer of
     * before while they load again, so what depends on it doesn't show and hide again while they load.
     * @param accounts - The accounts of the view.
     * @returns Whether there is an account, undefined while that isn't known yet.
     */
    protected resolveHasAccounts(accounts: ResourceRef<BankAccountModel[] | undefined>): Signal<boolean | undefined> {
        return linkedSignal<boolean | undefined, boolean | undefined>({
            source: () => accounts.hasValue() ? (accounts.value()?.length ?? 0) > 0 : undefined,
            computation: (hasAccounts, previous) => hasAccounts ?? previous?.value
        });
    }

    /**
     * Resolves whether more than one account is in use, so a view tells the accounts apart, like with a choice of the
     * account. A closed account tells nothing apart while one other is in use, as its statements are older.
     * @param accounts - The accounts.
     * @returns Whether more than one isn't closed.
     */
    protected resolveSeveralInUse(accounts: BankAccountModel[]): boolean {
        return accounts.filter(account => account.closedAt == undefined).length > 1;
    }

    /**
     * Gets the level of the headings of the sections below a heading.
     * @param level - The level of the heading.
     * @returns The level one below, or 6 below a heading of level 6, which has none below.
     */
    protected getSectionLevel(level: HeadingLevel): HeadingLevel {
        return SECTION_LEVELS[level];
    }

    /**
     * Resolves what the view says about a request the api refused: its message, or that it couldn't be sent.
     * @param error - What the request rejected with.
     * @returns The message, its paragraphs one per line.
     * @throws The error, when it is no answer of the api but a mistake for the error handler.
     */
    protected resolveErrorMessage(error: unknown): string {
        if (!(error instanceof HttpErrorResponse)) {
            throw error;
        }
        return ErrorResponseUtilities.findMessage(error) ?? this.commonLabels.requestFailed;
    }
}