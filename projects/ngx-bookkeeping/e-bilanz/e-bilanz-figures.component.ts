import { Component, inject, input, InputSignal, model, ModelSignal } from '@angular/core';
import { E_BILANZ_CONFIG, EBilanzPreparationLabels } from '@service-soft/ngx-bookkeeping/api';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputNumberComponent } from '@service-soft/ui/input-number';

import { EBilanzFigureRowView } from './e-bilanz-figure-row-view.model';
import { EBilanzFigures } from './e-bilanz-figures.type';

/**
 * The inputs of the figures of the statement of changes in fixed assets the user enters, a group for each row, and
 * nothing without a row. Only used by the preparation of the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-figures',
    templateUrl: './e-bilanz-figures.component.html',
    imports: [HeadingComponent, InputNumberComponent],
    // its heading, its text and its rows are items of the grid of the preparation.
    host: { class: 'contents' }
})
export class EBilanzFiguresComponent {
    /**
     * The rows whose figures the user enters.
     */
    readonly rows: InputSignal<EBilanzFigureRowView[]> = input.required<EBilanzFigureRowView[]>();

    /**
     * The step of the inputs, the minor unit of the currency.
     */
    readonly step: InputSignal<number> = input.required<number>();

    /**
     * The level of its heading.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * The figures the user entered, by the position of their row and the name of their column.
     */
    readonly figures: ModelSignal<EBilanzFigures> = model.required<EBilanzFigures>();

    /**
     * The texts of the preparation.
     */
    protected readonly labels: EBilanzPreparationLabels = inject(E_BILANZ_CONFIG).labels.preparation;

    /**
     * Changes a figure the user entered.
     * @param position - The position of its row.
     * @param column - The name of its column.
     * @param value - The figure, or undefined for none.
     */
    protected updateFigure(position: string, column: string, value: number | undefined): void {
        this.figures.update(figures => {
            const others: [string, number][] = Object.entries(figures[position] ?? {}).filter(([key]) => key !== column);
            const columns: [string, number][] = value == undefined ? others : [...others, [column, value]];
            const rows: [string, Record<string, number>][] = Object.entries(figures).filter(([key]) => key !== position);
            // a row without figures is left out, so it only shows while a finding asks for it
            return Object.fromEntries(columns.length ? [...rows, [position, Object.fromEntries(columns)]] : rows);
        });
    }
}