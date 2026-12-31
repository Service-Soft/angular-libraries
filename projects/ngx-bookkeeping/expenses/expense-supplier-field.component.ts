import { Component, computed, effect, ErrorHandler, inject, LOCALE_ID, resource, ResourceRef, runInInjectionContext, Signal } from '@angular/core';
import { faPlus } from '@fortawesome/free-solid-svg-icons/faPlus';
import { BOOKKEEPING_CONFIG, BookkeepingConfig, BookkeepingCountryUtilities, BookkeepingExpensesLabels, BookkeepingSupplierOption } from '@service-soft/ngx-bookkeeping/api';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { CalloutComponent } from '@service-soft/ui/callout';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectAction, InputSelectComponent } from '@service-soft/ui/input-select';
import { ExpenseSupplierModel } from 'zibri-contract';

import { type ExpenseSupplier } from './expense-supplier.entity';
import { type Expense } from './expense.entity';

/**
 * The supplier of an expense as one of the app: a select of the suppliers of the config, searched by typing, whose
 * list ends with adding one, or only its name where it is known already. What the expense keeps of it shows below. Only used
 * by the form of an expense.
 */
@Component({
    selector: 'ngx-expense-supplier-field',
    templateUrl: './expense-supplier-field.component.html',
    imports: [CalloutComponent, InputSelectComponent],
    host: { class: 'contents' }
})
export class ExpenseSupplierFieldComponent extends BaseEntityFieldDirective<Expense, BookkeepingSupplierOption> {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly locale: string = inject(LOCALE_ID);

    /**
     * The texts of the expenses.
     */
    protected readonly labels: BookkeepingExpensesLabels = this.config.labels.expenses;

    /**
     * The entry of the list that adds a supplier, undefined for an app that doesn't let the user add one here.
     */
    protected readonly action: InputSelectAction | undefined = this.config.addSupplier == undefined
        ? undefined
        : { label: this.labels.addSupplier, icon: faPlus };

    /**
     * Whether the user chooses the supplier, rather than one that is known already or that only shows.
     */
    protected readonly canChoose: Signal<boolean> = computed(() => !this.readonly() && this.entity().isSupplierFixed !== true);

    private readonly suppliers: ResourceRef<BookkeepingSupplierOption[] | undefined> = resource({
        params: () => this.canChoose() ? true : undefined,
        loader: async () => {
            const resolveSuppliers: (() => Promise<BookkeepingSupplierOption[]>) | undefined = this.config.resolveSuppliers;
            return resolveSuppliers == undefined ? [] : await runInInjectionContext(this.injector, resolveSuppliers);
        }
    });

    // the ones loaded, and one added since
    private readonly offered: Signal<BookkeepingSupplierOption[]> = computed(() => {
        const loaded: BookkeepingSupplierOption[] = this.suppliers.hasValue() ? this.suppliers.value() : [];
        const chosen: BookkeepingSupplierOption | undefined = this.value();
        return chosen == undefined || loaded.some(({ id }) => id === chosen.id) ? loaded : [...loaded, chosen];
    });

    /**
     * The suppliers to choose from.
     */
    protected readonly options: Signal<InputOption<string>[]> = computed(() => this.offered().map(({ id, label }) => ({ label, value: id })));

    /**
     * The id of the supplier of the expense.
     */
    protected readonly chosenId: Signal<string | undefined> = computed(() => this.value()?.id ?? this.entity().supplierId);

    /**
     * What the expense keeps of its supplier: its address, country and VAT ID, and its name where the select shows another or none.
     */
    protected readonly details: Signal<string[]> = computed(() => {
        const supplier: Partial<ExpenseSupplier> | undefined = this.entity().supplier;
        const isInFields: boolean = !this.readonly() && this.entity().supplierDiffers === true;
        if (supplier == undefined || isInFields || (this.canChoose() && this.chosenId() == undefined)) {
            return [];
        }
        const chosen: BookkeepingSupplierOption | undefined = this.canChoose() ? this.offered().find(({ id }) => id === this.chosenId()) : undefined;
        return [
            chosen?.label === supplier.name ? undefined : supplier.name,
            supplier.address?.replaceAll(/\s*\n\s*/g, ', '),
            supplier.countryId == undefined ? undefined : BookkeepingCountryUtilities.resolveName(supplier.countryId, this.locale),
            supplier.vatId
        ].filter(detail => detail != undefined && detail !== '').map(String);
    });

    /**
     * The seller the e-invoice names, while no supplier is chosen for it.
     */
    protected readonly unknownSeller: Signal<ExpenseSupplierModel | undefined> = computed(() => {
        return this.chosenId() == undefined ? this.entity().invoiceSeller : undefined;
    });

    constructor() {
        super();
        effect(() => {
            const error: Error | undefined = this.suppliers.error();
            if (error != undefined) {
                this.errorHandler.handleError(error);
            }
        });
    }

    /**
     * Takes the supplier the user chose.
     * @param id - Its id.
     */
    protected choose(id: string | undefined): void {
        this.value.set(this.offered().find(option => option.id === id));
    }

    /**
     * Lets the app add a supplier, starting with the seller of the e-invoice if none of the app is it, and chooses it.
     */
    protected async add(): Promise<void> {
        const addSupplier: BookkeepingConfig['addSupplier'] = this.config.addSupplier;
        if (addSupplier == undefined) {
            return;
        }
        try {
            const added: BookkeepingSupplierOption | undefined = await runInInjectionContext(
                this.injector,
                () => addSupplier(this.unknownSeller())
            );
            if (added != undefined) {
                this.value.set(added);
            }
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits the click.
            this.errorHandler.handleError(error);
        }
    }
}