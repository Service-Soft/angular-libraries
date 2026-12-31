import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { Component, computed, effect, ErrorHandler, inject, linkedSignal, LOCALE_ID, resource, ResourceRef, runInInjectionContext, Signal, untracked } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { EntityUtilities, PropertyMetadata } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { InvoiceItemModel, VatModel, VatSaleKindModel, VatSaleQuestionModel } from 'zibri-contract';

import { VatSaleCustomer } from './vat-sale-customer.model';
import { VatSaleFieldData } from './vat-sale-field-data.model';
import { VatSaleInvoice } from './vat-sale-invoice.model';
import { VatSaleUtilities } from './vat-sale.utilities';

/**
 * What the question depends on.
 */
type SaleParams = {
    /**
     * The day the VAT is judged by, at midnight UTC.
     */
    day: Date,
    /**
     * The customer as the invoice states it, undefined for one that only names it.
     */
    customer: Partial<VatSaleCustomer> | undefined,
    /**
     * The id of the customer.
     */
    recipientId: string | undefined
};

/**
 * The VAT of an item of an invoice, asked as what was sold, like a service or goods, as the api asks it for the customer: the
 * answer, with what follows from it below, and the VAT rate where several apply. It starts with the most likely answer, so for a
 * customer in the country of the company there is nothing to do. The component of a `@Property.custom` of the `vat` of an item,
 * whose items show as rows of the form of the invoice, with VatSaleFieldData as its `data`. For books that don't ask, it shows
 * nothing and keeps the VAT the item has, like its default.
 */
@Component({
    selector: 'ngx-vat-sale-field',
    templateUrl: './vat-sale-field.component.html',
    imports: [InputSelectComponent],
    // the form leaves no gap for it while it asks nothing
    host: { class: 'grid min-w-0 grid-cols-1 gap-4 empty:hidden', 'data-entity-field-optional': '' }
})
export class VatSaleFieldComponent extends BaseEntityFieldDirective<InvoiceItemModel, VatModel> {
    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly locale: string = inject(LOCALE_ID);

    /**
     * The label of the VAT rate.
     */
    protected readonly vatLabel: string = inject(BOOKKEEPING_CONFIG).labels.vat.tax;

    private readonly data: Signal<VatSaleFieldData> = computed(() => {
        const metadata: PropertyMetadata<InvoiceItemModel> = this.property().metadata;
        if (metadata.type !== 'custom') {
            throw this.resolveKindError('custom');
        }
        if (!this.isData(metadata.data)) {
            throw new TypeError(`The VAT field of "${this.property().key}" needs findCustomer in its data.`);
        }
        return metadata.data;
    });

    private readonly params: Signal<SaleParams | undefined> = computed(() => {
        const invoice: VatSaleInvoice = this.parent() ?? {};
        const day: Date | undefined = VatSaleUtilities.resolveDay(invoice);
        if (day == undefined) {
            return undefined;
        }
        const { company, countryId, vatNumber } = invoice.customerAddressData ?? {};
        return {
            day,
            // only what the question depends on, so that typing the rest of the address asks nothing
            customer: invoice.customerAddressData == undefined ? undefined : { company, countryId, vatNumber },
            recipientId: invoice.recipientId ?? undefined
        };
    }, { equal: (a, b) => EntityUtilities.isEqual(a, b) });

    private readonly loaded: ResourceRef<VatSaleQuestionModel | undefined> = resource({
        params: () => this.params(),
        loader: async ({ params }) => await this.findQuestion(params)
    });

    /**
     * What the api asks, undefined where it doesn't. The question before while another one loads, so that the field stays.
     */
    protected readonly question: Signal<VatSaleQuestionModel | undefined> = linkedSignal<
        { isLoading: boolean, question: VatSaleQuestionModel | undefined },
        VatSaleQuestionModel | undefined
    >({
        source: () => ({ isLoading: this.loaded.isLoading(), question: this.loaded.hasValue() ? this.loaded.value() : undefined }),
        computation: ({ isLoading, question }, previous) => isLoading ? previous?.value : question?.kinds.length ? question : undefined
    }).asReadonly();

    /**
     * What was sold, undefined while nothing says it.
     */
    protected readonly kind: Signal<VatSaleKindModel | undefined> = computed(() => {
        return this.question()?.kinds.find(({ name }) => name === this.value()?.kind);
    });

    /**
     * Whether the user needs to say what was sold: not where the item states a VAT the books take without it.
     */
    protected readonly isKindRequired: Signal<boolean> = computed(() => {
        return this.question()?.isRequired === true || this.value()?.kind != undefined || this.value() == undefined;
    });

    /**
     * What can have been sold, each with what it is of.
     */
    protected readonly kindOptions: Signal<InputOption<string>[]> = computed(() => {
        return (this.question()?.kinds ?? []).map(({ name, displayName, description }) => ({ value: name, label: displayName, description }));
    });

    // what the kind can state, with what the item states where it is something else, like an exemption by a provision
    private readonly vats: Signal<VatModel[]> = computed(() => {
        const vats: VatModel[] = this.kind()?.vats ?? [];
        const vat: VatModel | undefined = this.value();
        return vat == undefined || !vats.length || vats.some(candidate => this.isAlike(candidate, vat)) ? vats : [...vats, vat];
    });

    /**
     * The VAT to choose from, by its place among them.
     */
    protected readonly vatOptions: Signal<InputOption<number>[]> = computed(() => {
        return this.vats().map((vat, index) => ({ value: index, label: this.resolveVatLabel(vat) }));
    });

    /**
     * The place of the VAT of the item among them.
     */
    protected readonly vatIndex: Signal<number | undefined> = computed(() => {
        const vat: VatModel | undefined = this.value();
        const index: number = vat == undefined ? -1 : this.vats().findIndex(candidate => this.isAlike(candidate, vat));
        return index === -1 ? undefined : index;
    });

    constructor() {
        super();
        let previous: VatSaleQuestionModel | undefined;
        effect(() => {
            const question: VatSaleQuestionModel | undefined = this.question();
            untracked(() => {
                if (question == undefined || question === previous || this.readonly()) {
                    return;
                }
                const vat: VatModel | undefined = VatSaleUtilities.resolveAsked(this.value(), question, previous);
                previous = question;
                if (!EntityUtilities.isEqual(vat, this.value())) {
                    this.value.set(vat);
                }
            });
        });
        effect(() => {
            const error: Error | undefined = this.loaded.error();
            if (error != undefined) {
                // handed on rather than thrown: nothing awaits an effect.
                untracked(() => this.errorHandler.handleError(error));
            }
        });
    }

    /**
     * Takes what was sold, with the VAT that follows from it.
     * @param name - The name of the kind, undefined for none.
     */
    protected chooseKind(name: string | undefined): void {
        const kind: VatSaleKindModel | undefined = this.question()?.kinds.find(candidate => candidate.name === name);
        this.value.set(kind && VatSaleUtilities.resolveVat(this.value(), kind));
    }

    /**
     * Takes the VAT the user chose.
     * @param index - Its place among those to choose from.
     */
    protected chooseVat(index: number | undefined): void {
        const vat: VatModel | undefined = index == undefined ? undefined : this.vats()[index];
        if (vat != undefined) {
            this.value.set(vat);
        }
    }

    private async findQuestion({ day, customer, recipientId }: SaleParams): Promise<VatSaleQuestionModel | undefined> {
        const known: Partial<VatSaleCustomer> | undefined = customer ?? (
            recipientId == undefined
                ? undefined
                : await runInInjectionContext(this.injector, async () => await this.data().findCustomer(recipientId))
        );
        const query: ReturnType<typeof VatSaleUtilities.resolveQuery> = known && VatSaleUtilities.resolveQuery(day, known);
        try {
            return query && await this.bookkeepingService.findVatItemQuestion(query);
        }
        catch (error) {
            // whoever may write invoices, but not read the books, still writes them: the api refuses to issue what lacks an answer
            if (error instanceof HttpErrorResponse && error.status === Number(HttpStatusCode.Forbidden)) {
                return undefined;
            }
            throw error;
        }
    }

    private isAlike(a: VatModel, b: VatModel): boolean {
        return a.rate === b.rate && a.categoryCode === b.categoryCode;
    }

    private resolveVatLabel({ rate, exemptionReason }: VatModel): string {
        return exemptionReason ?? new Intl.NumberFormat(this.locale, { style: 'percent', maximumFractionDigits: 2 }).format(rate / 100);
    }

    // data is whatever the property says, so only its function is required to be there.
    private isData(data: unknown): data is VatSaleFieldData {
        return typeof data === 'object' && data != undefined && typeof Reflect.get(data, 'findCustomer') === 'function';
    }
}
