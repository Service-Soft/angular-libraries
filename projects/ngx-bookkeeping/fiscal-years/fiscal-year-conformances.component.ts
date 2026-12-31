import { Component, inject, input, InputSignal, model, ModelSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingFiscalYearsLabels } from '@service-soft/ngx-bookkeeping/api';
import { InputOption } from '@service-soft/ui/input';
import { InputBooleanComponent } from '@service-soft/ui/input-boolean';

// one counter for every instance, so no two of them give their headings the same id.
let nextId: number = 0;

/**
 * The rules of the law a new fiscal year is held to: those its legal form brings, shown, and those it can choose beside
 * them, like a small business of § 19 UStG. Only used by the dialog that adds a fiscal year.
 */
@Component({
    selector: 'ngx-fiscal-year-conformances',
    templateUrl: './fiscal-year-conformances.component.html',
    imports: [InputBooleanComponent],
    host: { class: 'grid gap-4 empty:hidden' }
})
export class FiscalYearConformancesComponent {
    /**
     * What the conformances are called that apply by the legal form.
     */
    readonly derivedLabels: InputSignal<string[]> = input.required<string[]>();

    /**
     * The conformances the user can choose beside them.
     */
    readonly options: InputSignal<InputOption<string>[]> = input.required<InputOption<string>[]>();

    /**
     * The names of the conformances the user chose.
     */
    readonly chosen: ModelSignal<string[]> = model.required<string[]>();

    /**
     * The texts of the fiscal years.
     */
    protected readonly labels: BookkeepingFiscalYearsLabels = inject(BOOKKEEPING_CONFIG).labels.fiscalYears;

    /**
     * The id of the heading of the rules the legal form brings.
     */
    protected readonly derivedId: string = `ngx-fiscal-year-conformances-derived-${nextId++}`;

    /**
     * Gets whether a conformance applies beside those of the legal form.
     * @param name - The name of the conformance.
     * @returns Whether the user chose it.
     */
    protected isChosen(name: string): boolean {
        return this.chosen().includes(name);
    }

    /**
     * Chooses a conformance that applies beside those of the legal form, or takes it back.
     * @param name - The name of the conformance.
     * @param chosen - Whether it applies.
     */
    protected choose(name: string, chosen: boolean): void {
        this.chosen.update(names => chosen ? [...names.filter(n => n !== name), name] : names.filter(n => n !== name));
    }
}