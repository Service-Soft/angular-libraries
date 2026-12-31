import { Component, computed, effect, ErrorHandler, inject, resource, ResourceRef, Signal, untracked } from '@angular/core';
import { BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { VatInvoiceSaleQuestionModel, VatSaleKindModel } from 'zibri-contract';

import { type VatQuestionAnswer } from './vat-question-answer.model';
import { VatQuestionSaleItemView } from './vat-question-sale-item-view.model';

/**
 * What was sold with the items of an issued invoice that charge no VAT, asked for each of them, as the api asks it for the
 * customer. Only used by the open questions.
 */
@Component({
    selector: 'ngx-vat-question-sale-field',
    templateUrl: './vat-question-sale-field.component.html',
    imports: [InputSelectComponent],
    host: { class: 'contents' }
})
export class VatQuestionSaleFieldComponent extends BaseEntityFieldDirective<VatQuestionAnswer, (string | undefined)[]> {
    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly sale: ResourceRef<VatInvoiceSaleQuestionModel | undefined> = resource({
        params: () => this.entity().invoiceId,
        loader: async ({ params }) => await this.bookkeepingService.resolveVatSaleQuestion(params)
    });

    private readonly loadedSale: Signal<VatInvoiceSaleQuestionModel | undefined> = computed(() => {
        return this.sale.hasValue() ? this.sale.value() : undefined;
    });

    private readonly kinds: Signal<VatSaleKindModel[]> = computed(() => this.loadedSale()?.question.kinds ?? []);

    /**
     * What is asked about each item, undefined while it loads.
     */
    protected readonly question: Signal<string | undefined> = computed(() => this.loadedSale()?.question.question);

    /**
     * The answers.
     */
    protected readonly options: Signal<InputOption<string>[]> = computed(() => {
        return this.kinds().map(({ name, displayName, description }) => ({ label: displayName, description, value: name }));
    });

    /**
     * The items with what was sold, as far as the user said it.
     */
    protected readonly items: Signal<VatQuestionSaleItemView[]> = computed(() => {
        return (this.loadedSale()?.items ?? []).map(({ name }, index) => {
            const kind: string | undefined = this.value()?.[index];
            return { name, kind, description: this.kinds().find(candidate => candidate.name === kind)?.description };
        });
    });

    constructor() {
        super();
        effect(() => {
            const sale: VatInvoiceSaleQuestionModel | undefined = this.loadedSale();
            untracked(() => {
                if (sale != undefined && this.value() == undefined) {
                    this.value.set(sale.items.map(() => sale.question.proposedKind ?? undefined));
                }
            });
        });
        effect(() => {
            const error: Error | undefined = this.sale.error();
            if (error != undefined) {
                // handed on rather than thrown: nothing awaits an effect.
                untracked(() => this.errorHandler.handleError(error));
            }
        });
    }

    /**
     * Takes what was sold with an item.
     * @param index - The index of the item.
     * @param kind - The name of the kind, undefined for none.
     */
    protected chooseKind(index: number, kind: string | undefined): void {
        this.value.set(this.items().map((item, i) => i === index ? kind : item.kind));
    }
}
