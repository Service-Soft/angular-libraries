import { afterNextRender, Component, computed, effect, ElementRef, ErrorHandler, inject, LOCALE_ID, resource, ResourceRef, Signal, viewChild } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAccountUtilities, BookkeepingAmountUtilities, BookkeepingDayUtilities, BookkeepingService, BookkeepingVatLabels } from '@service-soft/ngx-bookkeeping/api';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { BookkeepingAccountModel, VatCase, VatPurchaseAccountKindModel, VatUnchargedKindModel } from 'zibri-contract';

import { JournalEntryVatFix } from './journal-entry-vat-fix.model';
import { JournalEntryVatPurchaseUtilities } from './journal-entry-vat-purchase.utilities';
import { JournalEntryVatObstacle, JournalEntryVatReading } from './journal-entry-vat-reading.model';
import { JournalEntryVatRecord } from './journal-entry-vat-record.model';
import { JournalEntryVatSource } from './journal-entry-vat-source.type';
import { JournalEntryVatUtilities } from './journal-entry-vat.utilities';
import { type JournalEntry } from './journal-entry.entity';

let nextId: number = 0;

/**
 * What the lines of an entry mean for its VAT, in words, like '19 % VAT on €1,000.00: €190.00. Counts in March 2026.',
 * or what is missing for that, which keeps the entry from being posted, with a button that corrects the lines where only one correction is right. Another button
 * lets the user describe it instead. Only used by the form of an entry.
 */
@Component({
    selector: 'ngx-journal-entry-vat-field',
    templateUrl: './journal-entry-vat-field.component.html',
    imports: [ButtonComponent, CalloutComponent],
    host: { class: 'contents' }
})
export class JournalEntryVatFieldComponent extends BaseEntityFieldDirective<JournalEntry, JournalEntryVatSource> {
    private readonly locale: string = inject(LOCALE_ID);

    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly status: Signal<ElementRef<HTMLElement>> = viewChild.required<ElementRef<HTMLElement>>('status');

    /**
     * The id of the label.
     */
    protected readonly labelId: string = `ngx-journal-entry-vat-${nextId++}`;

    /**
     * The texts of the VAT.
     */
    protected readonly labels: BookkeepingVatLabels = inject(BOOKKEEPING_CONFIG).labels.vat;

    private readonly accounts: ResourceRef<BookkeepingAccountModel[] | undefined> = resource({
        loader: async () => await this.bookkeepingService.resolveAccounts()
    });

    private readonly reading: Signal<JournalEntryVatReading | undefined> = computed(() => JournalEntryVatUtilities.resolveReading(this.entity()));

    /**
     * Whether the user describes the VAT.
     */
    protected readonly isDescribed: Signal<boolean> = computed(() => this.value() === 'RECORDS');

    /**
     * What the lines mean for the VAT.
     */
    protected readonly sentences: Signal<string[]> = computed(() => {
        // input tax that counts in the same month comes right after the VAT it is of
        const orderOf: (record: JournalEntryVatRecord) => number = record => this.isDeductedAlike(record) ? 2 : Number(record.case === 'BUYER_VAT');
        return [...this.reading()?.records ?? []]
            .sort((a, b) => orderOf(a) - orderOf(b))
            .map(record => [this.resolveSubject(record), this.resolveTime(record)].filter(Boolean).join(' '));
    });

    /**
     * What keeps the lines from saying what the VAT is for, undefined for nothing.
     */
    protected readonly obstacle: Signal<string | undefined> = computed(() => {
        const obstacle: JournalEntryVatObstacle | undefined = this.reading()?.obstacle;
        return obstacle == undefined ? undefined : this.resolveObstacle(obstacle);
    });

    /**
     * The button that corrects the lines, undefined for none.
     */
    protected readonly fixLabel: Signal<string | undefined> = computed(() => {
        const fix: JournalEntryVatFix | undefined = JournalEntryVatUtilities.resolveFix(this.entity());
        const obstacle: JournalEntryVatObstacle | undefined = this.reading()?.obstacle;
        if (this.isDescribed() || fix == undefined || obstacle == undefined) {
            return undefined;
        }
        if (obstacle.kind === 'REVENUE_WITHOUT_VAT') {
            const rate: string = this.formatRates(obstacle.rates);
            return fix.kind === 'ADD' ? this.labels.addVat(rate) : this.labels.splitVat(rate);
        }
        return 'accountId' in obstacle ? this.labels.moveVat(this.getAccount(obstacle.accountId)) : undefined;
    });

    constructor() {
        super();
        effect(() => {
            const error: Error | undefined = this.accounts.error();
            if (error != undefined) {
                this.errorHandler.handleError(error);
            }
        });
    }

    /**
     * Corrects the lines, and focuses what they say then, as the button is gone.
     */
    protected fix(): void {
        this.value.set('FIXED_LINES');
        afterNextRender(() => this.focusStatus(), { injector: this.injector });
    }

    /**
     * Focuses what the lines say.
     */
    protected focusStatus(): void {
        this.status().nativeElement.focus();
    }

    private resolveSubject(record: JournalEntryVatRecord): string {
        const { readings } = this.labels;
        const { case: kind, rate = 0 } = record;
        const [net, tax]: string[] = [record.net, record.tax].map(amount => this.formatAmount(amount));
        switch (kind) {
            case VatCase.TAXED: {
                return rate === 0 ? readings.zeroRated(net ?? '') : readings.taxed(this.formatRate(rate), net ?? '', tax ?? '');
            }
            case VatCase.INPUT_TAX: {
                return readings.inputTax(this.formatRate(rate), net ?? '', tax ?? '');
            }
            case 'BUYER_VAT': {
                return readings.owedAsBuyer(this.formatRate(rate), net ?? '', tax ?? '');
            }
            case 'BUYER_INPUT_TAX': {
                return record.rate == undefined
                    ? readings.deductedOf(this.findKind(record)?.displayName ?? '', tax ?? '')
                    : readings.inputTax(this.formatRate(rate), net ?? '', tax ?? '');
            }
            case VatCase.EXEMPT: {
                return readings.exempt(net ?? '');
            }
            case VatCase.UNCHARGED: {
                const kinds: VatUnchargedKindModel[] = this.entity().vatBooks?.unchargedKinds ?? [];
                return readings.uncharged(net ?? '', kinds.find(({ name }) => name === record.saleKind)?.displayName ?? record.saleKind ?? '');
            }
            case VatCase.TRANSFER: {
                return readings.transfer(tax ?? '', this.getAccount(record.accountId));
            }
            default: {
                return '';
            }
        }
    }

    private resolveTime(record: JournalEntryVatRecord): string {
        if (record.case === VatCase.TRANSFER) {
            return '';
        }
        if (JournalEntryVatPurchaseUtilities.isPurchase(record.case) && (record.tax ?? 0) >= 0) {
            return this.resolvePurchaseTime(record);
        }
        const day: Date | 'WAITS' | 'BY_LAW' | undefined = JournalEntryVatUtilities.resolveOwedOn(record, this.entity());
        if (day === 'BY_LAW') {
            return '';
        }
        if (day === 'WAITS') {
            return record.case === VatCase.INPUT_TAX ? this.labels.deductedLater : this.labels.countsOncePaid;
        }
        return day == undefined
            ? this.labels.countsOnceReceived
            : this.labels.countsIn(BookkeepingDayUtilities.format(day, { year: 'numeric', month: 'long' }, this.locale));
    }

    // the law of the api decides the month, which it describes
    private resolvePurchaseTime(record: JournalEntryVatRecord): string {
        if (this.isDeductedAlike(record)) {
            return this.labels.deductedAlike;
        }
        const isMissing: boolean = JournalEntryVatUtilities.isPerformanceAsked(this.entity()) && this.entity().performanceStart == undefined;
        return [this.findKind(record)?.dayDescription, isMissing ? this.labels.countsOncePerformed : ''].filter(Boolean).join(' ');
    }

    private isDeductedAlike(record: JournalEntryVatRecord): boolean {
        return record.case === 'BUYER_INPUT_TAX' && record.rate != undefined;
    }

    private findKind({ kind }: JournalEntryVatRecord): VatPurchaseAccountKindModel | undefined {
        return JournalEntryVatPurchaseUtilities.findKind(this.entity().vatBooks?.purchaseAccounts ?? [], kind);
    }

    private resolveObstacle(obstacle: JournalEntryVatObstacle): string {
        const { obstacles } = this.labels;
        switch (obstacle.kind) {
            case 'REVENUE_WITHOUT_VAT': {
                return obstacles.revenueWithoutVat(this.getAccount(obstacle.accountIds[0]), this.formatRates(obstacle.rates));
            }
            case 'OTHER_AMOUNT': {
                const [tax, expected]: string[] = [obstacle.tax, obstacle.expected].map(amount => this.formatAmount(amount));
                return obstacles.otherAmount(this.getAccount(obstacle.accountId), tax ?? '', this.formatRate(obstacle.rate), expected ?? '');
            }
            case 'STILL_WAITS': {
                return obstacles.stillWaits(this.getAccount(obstacle.accountId));
            }
            case 'IS_OWED': {
                return obstacles.isOwed(this.getAccount(obstacle.accountId));
            }
            case 'CUSTOMER_PAYMENT': {
                return obstacles.customerPayment;
            }
            case 'NOT_OWED': {
                return obstacles.notOwed(this.getAccount(obstacle.accountId));
            }
            case 'UNCLEAR': {
                return obstacles.unclear;
            }
        }
    }

    private getAccount(id: string | undefined): string {
        const account: BookkeepingAccountModel | undefined = this.accounts.hasValue()
            ? this.accounts.value().find(candidate => candidate.id === id)
            : undefined;
        return account == undefined ? '' : BookkeepingAccountUtilities.getLabel(account);
    }

    private formatRates(rates: number[]): string {
        return rates.map(rate => this.formatRate(rate)).join(', ');
    }

    private formatRate(rate: number): string {
        return new Intl.NumberFormat(this.locale).format(rate);
    }

    private formatAmount(amount: number | undefined): string {
        const { currency } = this.entity();
        return currency == undefined || amount == undefined
            ? ''
            : BookkeepingAmountUtilities.format(String(amount), BookkeepingAmountUtilities.resolveFormat(currency, this.locale));
    }
}