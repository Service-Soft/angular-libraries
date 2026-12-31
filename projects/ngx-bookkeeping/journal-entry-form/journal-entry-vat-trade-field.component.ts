import { Component, computed, effect, ErrorHandler, inject, resource, ResourceRef, Signal, untracked } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAccountUtilities, BookkeepingService, BookkeepingVatLabels } from '@service-soft/ngx-bookkeeping/api';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { CalloutComponent } from '@service-soft/ui/callout';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { BookkeepingAccountModel, VatPaymentKindModel } from 'zibri-contract';

import { JournalEntryVatOpenTrade } from './journal-entry-vat-open-trade.model';
import { JournalEntryVatUtilities } from './journal-entry-vat.utilities';
import { type JournalEntry } from './journal-entry.entity';

/**
 * Asks what the VAT of something is that an entry buys or sells: of something sold as `vatOfSale`, else of something bought.
 * An answer the entry can't be posted with says what to do instead, and keeps it from being posted. Only used by the form of
 * an entry.
 */
@Component({
    selector: 'ngx-journal-entry-vat-trade-field',
    templateUrl: './journal-entry-vat-trade-field.component.html',
    imports: [CalloutComponent, InputSelectComponent],
    // one column that shrinks below its longest answer, which would be wider than a phone
    host: { class: 'grid grid-cols-1 gap-4' }
})
export class JournalEntryVatTradeFieldComponent extends BaseEntityFieldDirective<JournalEntry, string> {
    private readonly labels: BookkeepingVatLabels = inject(BOOKKEEPING_CONFIG).labels.vat;

    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly accounts: ResourceRef<BookkeepingAccountModel[] | undefined> = resource({
        loader: async () => await this.bookkeepingService.resolveAccounts()
    });

    private readonly isOfSale: Signal<boolean> = computed(() => this.property().key === 'vatOfSale');

    /**
     * What the api needs to know the VAT of.
     */
    protected readonly open: Signal<JournalEntryVatOpenTrade | undefined> = computed(() => {
        return this.isOfSale() ? JournalEntryVatUtilities.findOpenSale(this.entity()) : JournalEntryVatUtilities.findOpenPurchase(this.entity());
    });

    private readonly accountIds: Signal<string[]> = computed(() => this.open()?.accountIds ?? [], {
        equal: (a, b) => a.join(' ') === b.join(' ')
    });

    /**
     * The question with the accounts it is about, as an entry may book something else beside.
     */
    protected readonly questionLabel: Signal<string> = computed(() => {
        const question: string = this.open()?.question.question ?? '';
        const accounts: BookkeepingAccountModel[] = this.accounts.hasValue() ? this.accounts.value() : [];
        const traded: string = accounts
            .filter(({ id }) => this.accountIds().includes(id))
            .map(account => BookkeepingAccountUtilities.getLabel(account))
            .join(', ');
        return traded === '' ? question : this.labels.purchaseQuestion(question, traded);
    });

    /**
     * The answers to choose from, each with what it means.
     */
    protected readonly options: Signal<InputOption<string>[]> = computed(() => {
        return (this.open()?.question.kinds ?? []).map(({ name, displayName, description }) => ({ value: name, label: displayName, description }));
    });

    private readonly kind: Signal<VatPaymentKindModel | undefined> = computed(() => JournalEntryVatUtilities.findAnswer(this.open(), this.value()));

    // no record can say it, so an expense or lines with the VAT need to
    private readonly isBlocked: Signal<boolean> = computed(() => {
        const kind: VatPaymentKindModel | undefined = this.kind();
        return kind != undefined && kind.vatCase == undefined;
    });

    /**
     * What the answer means, once there is one. That of something bought that needs an expense says what to do, and shows below
     * the select instead.
     */
    protected readonly description: Signal<string | undefined> = computed(() => {
        return this.isBlocked() && !this.isOfSale() ? undefined : this.kind()?.description;
    });

    /**
     * What to do instead of posting the entry like this, for an answer it can't be posted with.
     */
    protected readonly nextStep: Signal<string | undefined> = computed(() => {
        if (!this.isBlocked()) {
            return undefined;
        }
        const { saleNeedsVat, postedSaleNeedsVat } = this.labels;
        return this.isOfSale() ? this.isPosted() ? postedSaleNeedsVat : saleNeedsVat : this.kind()?.description;
    });

    /**
     * Why the form isn't sent, while the entry can't be posted with the answer, else the problem of the api.
     */
    protected readonly validation: Signal<(() => string) | undefined> = computed(() => {
        if (!this.isBlocked()) {
            return this.problemValidation();
        }
        const { saleWithoutVat, purchaseNeedsExpense, postedPurchaseNeedsExpense } = this.labels;
        const message: string = this.isOfSale() ? saleWithoutVat : this.isPosted() ? postedPurchaseNeedsExpense : purchaseNeedsExpense;
        return () => message;
    });

    constructor() {
        super();
        // what was said of one account says nothing of another
        effect(() => {
            this.accountIds();
            untracked(() => this.value.set(undefined));
        });
        effect(() => {
            const error: Error | undefined = this.accounts.error();
            if (error != undefined) {
                this.errorHandler.handleError(error);
            }
        });
    }

    private isPosted(): boolean {
        return this.entity().postedOn != undefined;
    }
}
