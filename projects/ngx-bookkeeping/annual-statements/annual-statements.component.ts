import { NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { booleanAttribute,
    Component,
    computed,
    inject,
    input,
    InputSignal,
    InputSignalWithTransform,
    linkedSignal,
    resource,
    ResourceRef,
    Signal,
    signal,
    TemplateRef,
    viewChild,
    WritableSignal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AnnualStatementPhase,
    BookkeepingAnnualStatementLabels,
    BookkeepingDayUtilities,
    BookkeepingFiscalYearUtilities,
    BookkeepingLink,
    BookkeepingViewDirective } from '@service-soft/ngx-bookkeeping/api';
import { BadgeColor, BadgeComponent } from '@service-soft/ui/badge';
import { ButtonComponent } from '@service-soft/ui/button';
import { EmptyStateActionsComponent, EmptyStateComponent } from '@service-soft/ui/empty-state';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { LinkComponent } from '@service-soft/ui/link';
import { LocalTableColumn, LocalTableComponent } from '@service-soft/ui/local-table';
import { TableActionsComponent, TableCellContext } from '@service-soft/ui/table';
import { BookkeepingObligationModel, FiscalYearModel } from 'zibri-contract';

import { AnnualStatementRowView } from './annual-statement-row-view.model';

// the badge of a status: an open year is neutral, a closed one with something still to do stands out, and a done one
// is a success. Its text says the same, so the color is never the only cue.
const PHASE_COLORS: Record<AnnualStatementPhase, BadgeColor> = { open: 'neutral', closed: 'primary', done: 'success' };

/**
 * A template of a cell of the table.
 */
type AnnualStatementCell = TemplateRef<TableCellContext<AnnualStatementRowView>>;

/**
 * A closed fiscal year whose obligations load: its id, and when it was closed, so they load again once it is closed
 * again after a reopening.
 */
type ClosedFiscalYear = {
    // eslint-disable-next-line jsdoc/require-jsdoc
    fiscalYearId: string,
    // eslint-disable-next-line jsdoc/require-jsdoc
    closedAt: number
};

/**
 * The obligations of the closed fiscal years by their ids.
 */
type ObligationsByFiscalYear = Map<string, BookkeepingObligationModel[]>;

/**
 * The annual statements of the books of provideBookkeepingConfig, a fiscal year per row, the latest first:
 * `<ngx-annual-statements [fiscalYearLink]="getLink" canManage />`, with
 * `getLink = (fiscalYear: FiscalYearModel) => ['/annual-statements', fiscalYear.id]`. The routes are the app's: each row
 * links to the page of the year it gives, which shows `ngx-annual-statement` with that `fiscalYearId`.
 *
 * A row is a fiscal year whose annual statement was started, and every closed one. It shows what the fiscal year is
 * called, its days, how far its annual statement is, and the deadline of its next obligation that isn't done. Open is a
 * fiscal year that isn't closed; closed is one the api still asks something of, like filing its E-Bilanz; done is one
 * whose every obligation is done. The obligations of the closed fiscal years load in one request; when it fails, they
 * show as closed, without a deadline. An open year has no obligations yet, and so no deadline.
 *
 * With `canManage`, like with `bookkeeping.manage`, a select offers the open fiscal years whose annual statement isn't
 * started, the earliest first, and the earliest that ended chosen, and its button starts the annual statement of the one
 * chosen and opens it. The fiscal years themselves are added in `ngx-fiscal-years`. Its default is canManageFiscalYears
 * of provideBookkeepingConfig.
 */
@Component({
    selector: 'ngx-annual-statements',
    templateUrl: './annual-statements.component.html',
    imports: [
        BadgeComponent,
        ButtonComponent,
        EmptyStateActionsComponent,
        EmptyStateComponent,
        InputSelectComponent,
        LinkComponent,
        LocalTableComponent,
        NgTemplateOutlet,
        RouterLink,
        TableActionsComponent
    ],
    host: { class: 'block' }
})
export class AnnualStatementsComponent extends BookkeepingViewDirective {
    private readonly router: Router = inject(Router);

    /**
     * Resolves the link of a fiscal year to its annual statement, as routerLink takes it, like
     * `fiscalYear => ['/annual-statements', fiscalYear.id]`.
     */
    readonly fiscalYearLink: InputSignal<(fiscalYear: FiscalYearModel) => BookkeepingLink> = input.required<
        (fiscalYear: FiscalYearModel) => BookkeepingLink
    >();

    /**
     * Whether the user may start annual statements, like with `bookkeeping.manage`. The canManageFiscalYears of
     * provideBookkeepingConfig by default.
     */
    readonly canManage: InputSignalWithTransform<boolean, unknown> = input(
        this.config.canManageFiscalYears,
        { transform: booleanAttribute }
    );

    /**
     * The texts of the annual statements.
     */
    protected readonly labels: BookkeepingAnnualStatementLabels = this.config.labels.annualStatement;

    private readonly fiscalYearCell: Signal<AnnualStatementCell> = viewChild.required<AnnualStatementCell>('fiscalYearCell');

    private readonly statusCell: Signal<AnnualStatementCell> = viewChild.required<AnnualStatementCell>('statusCell');

    // the open fiscal years whose annual statement isn't started, the earliest first.
    private readonly notStarted: Signal<FiscalYearModel[]> = computed(() => {
        return this.getFiscalYears().filter(fiscalYear => !BookkeepingFiscalYearUtilities.isAnnualStatementStarted(fiscalYear));
    });

    /**
     * The fiscal years the select offers to start the annual statement of, the earliest first.
     */
    protected readonly startOptions: Signal<InputOption<string>[]> = computed(() => {
        return this.notStarted().map(fiscalYear => ({ label: this.resolveLabel(fiscalYear), value: fiscalYear.id }));
    });

    /**
     * The fiscal year chosen in the select: at first the earliest whose end has passed, or none while none has.
     */
    protected readonly chosenId: WritableSignal<string | undefined> = linkedSignal(() => {
        return BookkeepingFiscalYearUtilities.findDue(this.notStarted(), BookkeepingDayUtilities.resolveToday())?.id;
    });

    /**
     * Whether the select that starts an annual statement shows: with `canManage`, while a fiscal year is left to start.
     */
    protected readonly canCreate: Signal<boolean> = computed(() => this.canManage() && this.startOptions().length > 0);

    /**
     * Whether an annual statement is being started.
     */
    protected readonly creating: WritableSignal<boolean> = signal(false);

    // the closed fiscal years, whose obligations say whether their annual statement is done.
    private readonly closedFiscalYears: Signal<ClosedFiscalYear[]> = computed(() => {
        return this.getFiscalYears().flatMap(fiscalYear => {
            return fiscalYear.closedAt == undefined ? [] : [{ fiscalYearId: fiscalYear.id, closedAt: fiscalYear.closedAt.getTime() }];
        });
    });

    // the obligations of every closed fiscal year in one request, again whenever one is closed or reopened, and none
    // while no fiscal year is closed.
    private readonly obligations: ResourceRef<ObligationsByFiscalYear | undefined> = resource({
        params: () => this.closedFiscalYears(),
        loader: async ({ params }) => params.length === 0 ? new Map() : await this.findObligations()
    });

    /**
     * The fiscal years whose annual statement was started, the latest first.
     */
    protected readonly rows: Signal<AnnualStatementRowView[]> = computed(() => {
        const obligations: ObligationsByFiscalYear | undefined = this.obligations.hasValue() ? this.obligations.value() : undefined;
        return [...this.getFiscalYears()]
            .reverse()
            .filter(fiscalYear => BookkeepingFiscalYearUtilities.isAnnualStatementStarted(fiscalYear))
            // of an open one the api answers what is due during the year, which its annual statement doesn't wait for
            .map(fiscalYear => this.toRow(fiscalYear, fiscalYear.closedAt == undefined ? undefined : obligations?.get(fiscalYear.id)));
    });

    /**
     * The columns of the table, whose fiscal year links to its annual statement.
     */
    protected readonly columns: Signal<LocalTableColumn<AnnualStatementRowView>[]> = computed(() => [
        { key: 'fiscalYear', label: this.commonLabels.fiscalYear, value: row => row.fiscalYear, cell: this.fiscalYearCell() },
        { key: 'period', label: this.commonLabels.period, value: row => row.period },
        { key: 'status', label: this.labels.status, value: row => row.status, cell: this.statusCell() },
        { key: 'nextDeadline', label: this.labels.nextDeadline, value: row => row.nextDeadline }
    ]);

    /**
     * Whether the books or the obligations are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.fiscalYears.isLoading() || this.obligations.isLoading());

    /**
     * Whether the fiscal years couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.fiscalYears.error() != undefined);

    /**
     * Gets the key of a row.
     * @param row - The row.
     * @returns The id of its fiscal year.
     */
    protected readonly getRowKey: (row: AnnualStatementRowView) => string = row => row.id;

    /**
     * Starts the annual statement of the fiscal year chosen, and opens it.
     */
    protected async create(): Promise<void> {
        const fiscalYear: FiscalYearModel | undefined = this.notStarted().find(f => f.id === this.chosenId());
        if (fiscalYear == undefined) {
            return;
        }
        this.creating.set(true);
        try {
            const started: FiscalYearModel = await this.bookkeepingService.startAnnualStatement(fiscalYear.id);
            this.fiscalYears.update(fiscalYears => (fiscalYears ?? []).map(f => f.id === started.id ? started : f));
            await this.router.navigate(this.toCommands(this.fiscalYearLink()(started)));
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits the click.
            this.errorHandler.handleError(error);
        }
        finally {
            this.creating.set(false);
        }
    }

    // the link as the commands of the router, which a url is one of.
    private toCommands(link: BookkeepingLink): unknown[] {
        return typeof link === 'string' ? [link] : link;
    }

    // the obligations of the closed fiscal years, or undefined when the api couldn't answer them, which leaves the years
    // closed without a deadline instead of failing the whole table.
    private async findObligations(): Promise<ObligationsByFiscalYear | undefined> {
        try {
            return new Map((await this.bookkeepingService.findObligations()).map(y => [y.fiscalYearId, y.obligations]));
        }
        catch (error) {
            // a failed request is the answer, anything else a mistake for the error handler.
            if (!(error instanceof HttpErrorResponse)) {
                throw error;
            }
            return undefined;
        }
    }

    private toRow(fiscalYear: FiscalYearModel, obligations: BookkeepingObligationModel[] | undefined): AnnualStatementRowView {
        const phase: AnnualStatementPhase = BookkeepingFiscalYearUtilities.resolvePhase(fiscalYear, obligations);
        const nextDeadline: Date | undefined = this.findNextDeadline(obligations ?? []);
        return {
            id: fiscalYear.id,
            fiscalYear: this.resolveLabel(fiscalYear),
            link: this.fiscalYearLink()(fiscalYear),
            period: `${this.formatDay(fiscalYear.start)} – ${this.formatDay(fiscalYear.end)}`,
            phase,
            status: this.getStatus(phase),
            statusColor: PHASE_COLORS[phase],
            nextDeadline: nextDeadline == undefined ? '' : this.formatDay(nextDeadline)
        };
    }

    // the earliest deadline of the obligations that aren't done.
    private findNextDeadline(obligations: BookkeepingObligationModel[]): Date | undefined {
        return obligations
            .filter(obligation => obligation.fulfilledAt == undefined)
            .map(obligation => new Date(obligation.dueOn))
            .sort((a, b) => a.getTime() - b.getTime())[0];
    }

    private getStatus(phase: AnnualStatementPhase): string {
        switch (phase) {
            case 'open': {
                return this.labels.phaseOpen;
            }
            case 'closed': {
                return this.labels.phaseClosed;
            }
            case 'done': {
                return this.labels.phaseDone;
            }
        }
    }

    private resolveLabel(fiscalYear: FiscalYearModel): string {
        return BookkeepingFiscalYearUtilities.resolveLabel(fiscalYear, this.config.dateFormat, this.locale);
    }
}