import { inject, Injectable, LOCALE_ID } from '@angular/core';
import { BookkeepingAmountUtilities, BookkeepingDayUtilities, BookkeepingPerformanceUtilities, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { EntityService } from '@service-soft/ngx-entity/service';
import { BookkeepingSettingsModel, JournalEntryDetailsModel, NewJournalEntryLineModel, NewJournalEntryModel } from 'zibri-contract';

import { JournalEntryLine } from './journal-entry-line.model';
import { JournalEntryVatBooks } from './journal-entry-vat-books.model';
import { JournalEntryVatUtilities } from './journal-entry-vat.utilities';
import { JournalEntry } from './journal-entry.entity';
import { JournalEntryUtilities } from './journal-entry.utilities';

/**
 * Posts the entries of the books of provideBookkeepingConfig for ngx-entity, like the dialog the journal opens with
 * `canPost`, through the BookkeepingService: creating posts an entry, which is never changed or deleted afterwards,
 * only reversed. Its days are the local days the date inputs show, and its amounts are sent in the minor units of its
 * currency.
 * Not provided in the root: the view of this entry point that uses it provides its own, and a component of yours that
 * uses it adds it to its providers.
 */
@Injectable()
export class JournalEntryService extends EntityService<JournalEntry> {
    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly locale: string = inject(LOCALE_ID);

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly entity: typeof JournalEntry = JournalEntry;

    // eslint-disable-next-line jsdoc/require-jsdoc
    readonly baseUrl: string = this.bookkeepingService.resolveEntriesUrl();

    /**
     * Resolves what the form of a new entry needs to know about the VAT, to open it with as its `vatBooks`. The posting
     * rules, the accounts of what was bought, sold and paid, what may be sold without VAT and what a return states apart only
     * load for books with a VAT method.
     * @param settings - The settings of the books, loaded without them.
     * @returns What the books say about the VAT.
     */
    async resolveVatBooks(settings?: BookkeepingSettingsModel): Promise<JournalEntryVatBooks> {
        const methods: JournalEntryVatBooks['methods'] = (settings ?? await this.bookkeepingService.resolveSettings()).vatMethods ?? [];
        if (methods.length === 0) {
            return {
                methods,
                ruleSets: [],
                purchaseAccounts: [],
                paymentAccounts: { questions: [], paidFromAccountIds: [], costAccountIds: [] },
                unchargedKinds: [],
                statedKinds: []
            };
        }
        const [ruleSets, purchaseAccounts, paymentAccounts, unchargedKinds, statedKinds]: [
            JournalEntryVatBooks['ruleSets'],
            JournalEntryVatBooks['purchaseAccounts'],
            JournalEntryVatBooks['paymentAccounts'],
            JournalEntryVatBooks['unchargedKinds'],
            JournalEntryVatBooks['statedKinds']
        ] = await Promise.all([
            this.bookkeepingService.findPostingRuleSets(),
            this.bookkeepingService.findVatPurchaseAccounts(),
            this.bookkeepingService.findVatPaymentAccounts(),
            this.bookkeepingService.findVatUnchargedKinds(),
            this.bookkeepingService.findVatStatedKinds()
        ]);
        return { methods, ruleSets, purchaseAccounts, paymentAccounts, unchargedKinds, statedKinds };
    }

    // the form only submits with every value it requires, and with its lines balanced.
    override async create(values: Partial<JournalEntry>): Promise<JournalEntry> {
        const fractionDigits: number = JournalEntryUtilities.resolveCurrency(values.currency, this.locale)?.fractionDigits ?? 2;
        const documentReference: string = values.documentReference?.trim() ?? '';
        const entry: NewJournalEntryModel = {
            documentDate: BookkeepingDayUtilities.resolveDay(values.documentDate ?? new Date()),
            postingDate: BookkeepingDayUtilities.resolveDay(values.postingDate ?? new Date()),
            ...BookkeepingPerformanceUtilities.resolveDays(values),
            // eslint-disable-next-line unicorn/no-null -- the api takes null for an entry without a document number
            documentReference: documentReference || null,
            text: values.text?.trim() ?? '',
            lines: (values.lines ?? []).map(line => this.toNewLine(line, fractionDigits)),
            ...[
                JournalEntryVatUtilities.isAsked(values),
                JournalEntryVatUtilities.findOpenSale(values) != undefined,
                JournalEntryVatUtilities.findOpenPurchase(values) != undefined
            ].some(Boolean) ? { vatRecords: JournalEntryVatUtilities.resolveRecords(values) } : {}
        };
        return this.toEntry(await this.bookkeepingService.postEntry(entry), values.currency);
    }

    // a line of the form has an account and an amount on one side, which the api takes in minor units.
    private toNewLine(line: JournalEntryLine, fractionDigits: number): NewJournalEntryLineModel {
        const accountId: string = line.accountId ?? '';
        const toDecimal: (amount: number) => string = amount => BookkeepingAmountUtilities.resolveDecimal(
            BookkeepingAmountUtilities.resolveMinorUnits(amount, fractionDigits),
            fractionDigits
        );
        return line.debit == undefined ? { accountId, credit: toDecimal(line.credit ?? 0) } : { accountId, debit: toDecimal(line.debit) };
    }

    // the entry as the form shows it: its days as the local days the date inputs take, and its amounts as numbers.
    private toEntry(details: JournalEntryDetailsModel, currency: string = ''): JournalEntry {
        const { entry, lines } = details;
        return {
            id: entry.id,
            sequence: entry.sequence,
            currency,
            documentDate: BookkeepingDayUtilities.resolveLocalDate(entry.documentDate),
            postingDate: BookkeepingDayUtilities.resolveLocalDate(entry.postingDate),
            ...BookkeepingPerformanceUtilities.resolveLocalPeriod(entry),
            documentReference: entry.documentReference ?? undefined,
            text: entry.text,
            lines: lines.map(line => ({
                accountId: line.accountId,
                debit: line.debit == undefined ? undefined : Number(line.debit),
                credit: line.credit == undefined ? undefined : Number(line.credit)
            }))
        };
    }
}