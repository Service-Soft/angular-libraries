import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, InputSignal, output, OutputEmitterRef, Signal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAnnualStatementLabels, BookkeepingObligationsLabels } from '@service-soft/ngx-bookkeeping/api';
import { ObligationComponent } from '@service-soft/ngx-bookkeeping/obligation';
import { DetailsComponent, SummaryComponent } from '@service-soft/ui/details';
import { BookkeepingObligationModel } from 'zibri-contract';

import { AnnualStatementObligationView } from './annual-statement-obligation-view.model';

/**
 * The obligations of a fiscal year, the last step of its annual statement: what the api asks of it, or will ask once it
 * is closed, each with what can be done about it. Those of a part of the fiscal year, like the return of the VAT of a month,
 * are folded below the others, also before it is closed. Internal to the annual statement, which opens the dialogs.
 */
@Component({
    selector: 'ngx-annual-statement-obligations',
    templateUrl: './annual-statement-obligations.component.html',
    imports: [DetailsComponent, NgTemplateOutlet, ObligationComponent, SummaryComponent]
})
export class AnnualStatementObligationsComponent {
    /**
     * The texts of the annual statement.
     */
    protected readonly labels: BookkeepingAnnualStatementLabels = inject(BOOKKEEPING_CONFIG).labels.annualStatement;

    private readonly obligationLabels: BookkeepingObligationsLabels = inject(BOOKKEEPING_CONFIG).labels.obligations;

    /**
     * The id of the fiscal year.
     */
    readonly fiscalYearId: InputSignal<string> = input.required<string>();

    /**
     * The obligations, each with its action.
     */
    readonly views: InputSignal<AnnualStatementObligationView[]> = input.required<AnnualStatementObligationView[]>();

    /**
     * Whether they couldn't be loaded.
     */
    readonly failed: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether the fiscal year is open, so they are what it will ask for once closed, without actions yet.
     */
    readonly expected: InputSignal<boolean> = input.required<boolean>();

    /**
     * How amounts are written, undefined while that loads.
     */
    readonly format: InputSignal<Intl.NumberFormat | undefined> = input<Intl.NumberFormat>();

    /**
     * The obligations of the whole fiscal year.
     */
    protected readonly yearly: Signal<AnnualStatementObligationView[]> = computed(() => {
        return this.views().filter(({ obligation }) => obligation.fulfillableFrom == undefined);
    });

    /**
     * The obligations of a part of it.
     */
    protected readonly ofPeriods: Signal<AnnualStatementObligationView[]> = computed(() => {
        return this.views().filter(({ obligation }) => obligation.fulfillableFrom != undefined);
    });

    /**
     * What the obligations of a part of it are headed by, with how many aren't done.
     */
    protected readonly periodsLabel: Signal<string> = computed(() => {
        const open: number = this.ofPeriods().filter(({ obligation }) => obligation.fulfilledAt == undefined).length;
        return this.obligationLabels.duringYear(open, this.ofPeriods().length);
    });

    /**
     * Emits an obligation the user marked as done, as the api answered it.
     */
    readonly changed: OutputEmitterRef<BookkeepingObligationModel> = output<BookkeepingObligationModel>();

    /**
     * Emits the obligation whose action the user chose.
     */
    readonly actionChosen: OutputEmitterRef<AnnualStatementObligationView> = output<AnnualStatementObligationView>();

    /**
     * Emits the obligation whose notice of the tax office the user records.
     */
    readonly assessChosen: OutputEmitterRef<AnnualStatementObligationView> = output<AnnualStatementObligationView>();
}