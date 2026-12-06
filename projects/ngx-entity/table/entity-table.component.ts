import { NgTemplateOutlet } from '@angular/common';
import { booleanAttribute, Component, computed, effect, ErrorHandler, inject, Injector, input, InputSignal, InputSignalWithTransform, linkedSignal, LOCALE_ID, model, ModelSignal, output, OutputEmitterRef, resource, ResourceRef, Signal, signal, TemplateRef, WritableSignal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
// only the type: the dialogs are imported when they are first used.
import type { EntityDialogService } from '@service-soft/ngx-entity/dialog';
import { EntityCondition, EntityProperty, EntityUtilities } from '@service-soft/ngx-entity/entity';
// only the type: the export is imported when it is first used.
import type { EntityExportFormat, EntityExportUtilities } from '@service-soft/ngx-entity/export';
import { EntityAction, EntityPageQuery, EntityService } from '@service-soft/ngx-entity/service';
import { ButtonComponent } from '@service-soft/ui/button';
// only the type: the dialogs are imported when they are first used.
import type { ConfirmDialogData } from '@service-soft/ui/dialog';
import { TABLE_CONFIG, TableActionsComponent, TableColumn, TableComponent, TableConfig, TableFilters, TableOrder, TableRowColor, TableRowContext } from '@service-soft/ui/table';
import { FilterConfig, FilterValue, OrderConfig, PaginationResult } from 'zibri-contract';

import { EntityTableColumnInput } from './entity-table-column.model';
import { EntityTableConfig } from './entity-table-config.model';
import { ENTITY_TABLE_CONFIG } from './entity-table-config.provider';
import { EntityTableEdit } from './entity-table-edit.type';
import { EntityTableUtilities } from './entity-table.utilities';

// how long the user has to stop typing in a filter before the table asks the server.
const FILTER_DELAY: number = 300;

const NO_ROWS: PaginationResult<never> = { items: [], totalAmount: 0 };

/**
 * Takes a condition input set as a bare attribute, like `<ngx-entity-table canDelete>`, which gets an empty string, as
 * true.
 * @param value - The value of the input.
 * @returns The condition.
 */
function toCondition<T>(value: EntityCondition<T> | ''): EntityCondition<T> {
    return value === '' || value;
}

/**
 * A table of the entities of a service, a page at a time from the server: a column per key, with its header and text
 * from the decorators of the entity, sortable and filtered as far as the filter and order of the service allow.
 * It creates, edits and deletes the entities as well, when it is told to: in dialogs, or on pages of their own. The
 * page, order, filters and selection can be bound two-way, to keep them, but don't have to be. Call reload after the
 * entities changed elsewhere.
 * What you put inside of it, like a description, shows below its label, in the frame of the table. An element with the
 * attribute entityTableAction, like `<button ui-button entityTableAction>`, shows next to its buttons instead, like one
 * that does something with the selected entities.
 */
@Component({
    selector: 'ngx-entity-table',
    templateUrl: './entity-table.component.html',
    imports: [TableComponent, TableActionsComponent, ButtonComponent, NgTemplateOutlet],
    host: { class: 'block', '[attr.aria-busy]': 'loading()' }
})
export class EntityTableComponent<
    T extends object,
    F extends FilterConfig<T> = FilterConfig<T>,
    O extends OrderConfig<T> = OrderConfig<T>
> {
    private readonly config: EntityTableConfig = inject(ENTITY_TABLE_CONFIG);

    private readonly tableConfig: TableConfig = inject(TABLE_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly injector: Injector = inject(Injector);

    // only an app with routes edits on pages.
    private readonly router: Router | null = inject(Router, { optional: true });

    private readonly route: ActivatedRoute | null = inject(ActivatedRoute, { optional: true });

    /**
     * The service of the entities.
     */
    readonly service: InputSignal<EntityService<T, F, O>> = input.required<EntityService<T, F, O>>();

    /**
     * What the table shows, like 'Tasks'. It shows above the table, next to its buttons, which screen readers say on
     * entering it.
     */
    readonly label: InputSignal<string> = input.required<string>();

    /**
     * Whether the label is only read by screen readers, like when a heading above the table says the same already.
     */
    readonly hideLabel: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * The columns, by the keys of their properties, or with what they change.
     */
    readonly columns: InputSignal<EntityTableColumnInput<T>[]> = input.required<EntityTableColumnInput<T>[]>();

    /**
     * How many rows a page has. The user changes it below the table, bind it with [(pageSize)].
     */
    readonly pageSize: ModelSignal<number> = model(this.tableConfig.pageSize);

    /**
     * Whether the rows have checkboxes that select them.
     */
    readonly selectable: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * Whether the rows open, which says so through opened.
     */
    readonly opens: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * The template of the actions of a row, like a menu. It gets the entity as `let-row`.
     */
    readonly actions: InputSignal<TemplateRef<TableRowContext<T>> | undefined> = input<TemplateRef<TableRowContext<T>>>();

    /**
     * The color a row is drawn on, like `invoice => invoice.overdue ? 'error' : undefined`, like the one of ui-table.
     * Never the only cue: a column says what it means as well.
     */
    readonly rowColor: InputSignal<((row: T) => TableRowColor | undefined) | undefined> = input<(row: T) => TableRowColor | undefined>();

    /**
     * What else the user can do with an entity in the dialog that edits it, as items of a menu at its heading, like
     * sending an invoice. A page gets them from the options of its route.
     */
    readonly editActions: InputSignal<EntityAction<T>[]> = input<EntityAction<T>[]>([]);

    /**
     * The heading of the dialog that edits an entity, or a function of the entity, like `task => task.title`. The one of
     * provideEntityFormConfig by default. A page gets it from the options of its route.
     */
    readonly editTitle: InputSignal<string | ((entity: T) => string) | undefined> = input<string | ((entity: T) => string)>();

    /**
     * Where the table edits its entities: in a dialog, or on a page at the route `:id` below the route of the table.
     * Opening a row edits its entity. Undefined for neither, which leaves opened to you. The default comes from
     * provideEntityTableConfig, undefined unless it says otherwise.
     */
    readonly edit: InputSignal<EntityTableEdit | undefined> = input<EntityTableEdit | undefined>(this.config.edit);

    /**
     * Where the table creates an entity: in a dialog, or on a page at the route `new` below the route of the table.
     * Where edit says by default, or provideEntityTableConfig.
     */
    readonly create: InputSignal<EntityTableEdit | undefined> = input<EntityTableEdit | undefined>(this.config.create);

    /**
     * Whether a button above the table creates an entity, where create says.
     */
    readonly canCreate: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * A filter every page is asked for, on top of the filters of the user, which shows no input, like the tasks of one
     * project: `{ projectId: project.id }`.
     */
    readonly fixedFilter: InputSignal<FilterValue<T, F>> = input<FilterValue<T, F>>({});

    /**
     * The values an entity the table creates starts with, on top of the defaults of its properties, like
     * `{ projectId: project.id }`.
     */
    readonly createValues: InputSignal<Partial<T>> = input<Partial<T>>({});

    /**
     * Whether a row has a button that deletes its entity, after asking, and so does the dialog or page that edits it:
     * for every row, or a function of its entity, like `task => task.createdBy === user.id`. A page gets it from the
     * options of its route.
     */
    readonly canDelete: InputSignalWithTransform<EntityCondition<T>, EntityCondition<T> | ''> = input(false, { transform: toCondition<T> });

    /**
     * Whether the user may change an entity: for every row, or a function of its entity. When they may not, its row
     * opens it read-only. A page gets it from the options of its route.
     */
    readonly canUpdate: InputSignalWithTransform<EntityCondition<T>, EntityCondition<T> | ''> = input(true, { transform: toCondition<T> });

    /**
     * Whether a button above the table imports entities from a json file, with the import of the service.
     */
    readonly canImport: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * Whether buttons above the table export the selected entities as json, csv or xml, which makes the rows selectable.
     */
    readonly canExport: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * The current page, from 1 on.
     */
    readonly page: ModelSignal<number> = model(1);

    /**
     * The order of the rows, none by default.
     */
    readonly order: ModelSignal<TableOrder | undefined> = model<TableOrder>();

    /**
     * The filters of the rows, by the key of their column.
     */
    readonly filters: ModelSignal<TableFilters> = model<TableFilters>({});

    /**
     * The selected entities, of every page.
     */
    readonly selected: ModelSignal<T[]> = model<T[]>([]);

    /**
     * Emits the entity the user opens.
     */
    readonly opened: OutputEmitterRef<T> = output<T>();

    /**
     * The columns of the ui-table.
     */
    protected readonly tableColumns: Signal<TableColumn<T>[]> = computed(() => {
        const service: EntityService<T, F, O> = this.service();
        const properties: EntityProperty<T>[] = EntityUtilities.resolveProperties(service.entity);
        return EntityTableUtilities.resolveColumns(properties, this.columns(), service.filter, service.order, this.config, this.locale);
    });

    /**
     * The filters the server is asked for, once the user stopped typing.
     */
    private readonly requestedFilters: WritableSignal<TableFilters> = signal(this.filters());

    /**
     * The page the server answered.
     */
    private readonly result: ResourceRef<PaginationResult<T> | undefined> = resource({
        params: (): EntityPageQuery<T, F, O> => ({
            page: this.page(),
            limit: this.pageSize(),
            order: EntityTableUtilities.resolveOrder<T, O>(this.order()),
            filter: { ...EntityTableUtilities.resolveFilter<T, F>(this.requestedFilters(), this.service().filter), ...this.fixedFilter() }
        }),
        loader: async ({ params }) => await this.service().resolvePage(params)
    });

    /**
     * The rows that show: the last page the server answered, also while the next one loads.
     */
    protected readonly shown: Signal<PaginationResult<T>> = linkedSignal<PaginationResult<T> | undefined, PaginationResult<T>>({
        source: this.result.value,
        computation: (value, previous) => value ?? previous?.value ?? NO_ROWS
    });

    /**
     * Whether a page is loading.
     */
    protected readonly loading: Signal<boolean> = computed(() => this.result.isLoading());

    /**
     * The texts of the table.
     */
    protected readonly labels: EntityTableConfig = this.config;

    /**
     * Whether the rows open: when opened is wanted, or the table edits them.
     */
    protected readonly rowsOpen: Signal<boolean> = computed(() => this.opens() || this.edit() != undefined);

    /**
     * Whether the rows can be selected: when the table says so, or to export them.
     */
    protected readonly rowsSelectable: Signal<boolean> = computed(() => this.selectable() || this.canExport());

    /**
     * The formats the selected entities are exported in, none without canExport.
     */
    protected readonly exportFormats: Signal<EntityExportFormat[]> = computed(() => this.canExport() ? ['json', 'csv', 'xml'] : []);

    /**
     * Whether the rows have actions: your own, or the button that deletes.
     */
    protected readonly hasRowActions: Signal<boolean> = computed(() => this.actions() != undefined || this.canDelete() !== false);

    /**
     * What identifies a row, its id, which keeps it selected while it is loaded again.
     */
    protected readonly rowKey: Signal<(row: T) => unknown> = computed(() => {
        const service: EntityService<T, F, O> = this.service();
        return row => service.getId(row);
    });

    constructor() {
        effect(onCleanup => {
            const filters: TableFilters = this.filters();
            const timeout: ReturnType<typeof setTimeout> = setTimeout(() => this.requestedFilters.set(filters), FILTER_DELAY);
            onCleanup(() => clearTimeout(timeout));
        });
        // a page that couldn't be loaded goes where every other error goes, like a dialog of ngx-error-handling.
        const errorHandler: ErrorHandler = inject(ErrorHandler);
        effect(() => {
            const error: Error | undefined = this.result.error();
            if (error != undefined) {
                errorHandler.handleError(error);
            }
        });
    }

    /**
     * Loads the current page again, like after an entity was created, changed or deleted.
     */
    reload(): void {
        this.result.reload();
    }

    /**
     * Resolves the name of the button that deletes an entity: its text and the first value of the row, which says
     * which entity it deletes, as every row has one.
     * @param row - The entity.
     * @returns The name.
     */
    protected resolveDeleteLabel(row: T): string {
        const first: TableColumn<T> | undefined = this.tableColumns()[0];
        return first == undefined
            ? this.labels.deleteLabel
            : $localize`:@@ngx-entity.table.deleteRowLabel:${this.labels.deleteLabel}:deleteLabel: ${first.value(row)}:value:`;
    }

    /**
     * Whether the user may delete an entity.
     * @param row - The entity.
     * @returns True when canDelete says so for it.
     */
    protected isDeletable(row: T): boolean {
        return EntityUtilities.resolveCondition(this.canDelete(), row);
    }

    /**
     * Opens an entity: emits it, and edits it where edit says, read-only when canUpdate says no.
     * @param row - The entity.
     */
    protected async open(row: T): Promise<void> {
        this.opened.emit(row);
        if (this.edit() === 'page') {
            await this.navigate(this.service().getId(row));
            return;
        }
        if (this.edit() !== 'dialog') {
            return;
        }
        const deletable: boolean = this.isDeletable(row);
        const canUpdate: EntityCondition<T> = this.canUpdate();
        const saved: T | undefined = await (await this.resolveDialogs()).edit(this.service(), row, {
            readonly: entity => !EntityUtilities.resolveCondition(canUpdate, entity),
            canDelete: this.canDelete(),
            actions: this.editActions(),
            title: this.editTitle()
        });
        // the dialog answers undefined after deleting as well, which only one that could delete may have done, and the
        // entity after an action changed it.
        if (saved != undefined || deletable) {
            this.reload();
        }
    }

    /**
     * Creates an entity where create says, else where edit says.
     */
    protected async startCreating(): Promise<void> {
        const where: EntityTableEdit | undefined = this.create() ?? this.edit();
        if (where === 'page') {
            await this.navigate('new');
        }
        else if (await (await this.resolveDialogs()).create(this.service(), { values: this.createValues() }) != undefined) {
            this.reload();
        }
    }

    /**
     * Deletes an entity, after asking unless provideEntityDialogConfig says otherwise.
     * @param row - The entity.
     */
    protected async delete(row: T): Promise<void> {
        if (await (await this.resolveDialogs()).delete(this.service(), row)) {
            this.reload();
        }
    }

    /**
     * Imports the entities of the json file the user chose, and loads the page again. A refused file goes to the
     * ErrorHandler.
     * @param inputElement - The file input.
     */
    protected async import(inputElement: HTMLInputElement): Promise<void> {
        const file: File | undefined = inputElement.files?.[0];
        // empty, so the same file can be chosen again
        inputElement.value = '';
        // only waits when it asks, so the import starts right away otherwise.
        if (file == undefined || (this.config.confirmImport && !await this.confirmImport())) {
            return;
        }
        try {
            await this.service().import(file);
            this.reload();
        }
        catch (error) {
            this.injector.get(ErrorHandler).handleError(error);
        }
    }

    /**
     * Saves the selected entities as a file of a format.
     * @param format - The format.
     */
    protected async export(format: EntityExportFormat): Promise<void> {
        // loaded when it is first used, like the dialogs.
        const { EntityExportUtilities: exporter } = await import('@service-soft/ngx-entity/export');
        exporter.download(this.resolveExport(exporter, format), this.labels.exportFileName, format);
    }

    private resolveExport(exporter: typeof EntityExportUtilities, format: EntityExportFormat): string {
        const entities: T[] = this.selected();
        switch (format) {
            case 'json': {
                return exporter.resolveJson(entities);
            }
            case 'csv': {
                return exporter.resolveCsv(entities, this.tableColumns(), this.labels.csvSeparator);
            }
            case 'xml': {
                return exporter.resolveXml(entities);
            }
        }
    }

    // the dialogs of ui are loaded when they are first used, like the ones of the form.
    private async confirmImport(): Promise<boolean> {
        const { DialogService: dialogService, ConfirmDialogComponent: confirmDialog } = await import('@service-soft/ui/dialog');
        const data: ConfirmDialogData = {
            title: this.config.importTitle,
            paragraphs: this.config.importParagraphs,
            confirmButtonLabel: this.config.importConfirmLabel,
            cancelButtonLabel: this.config.importCancelLabel
        };
        return await this.injector.get(dialogService).open<boolean>(confirmDialog, data).closed === true;
    }

    // loaded when it is first used, so a table that only shows its entities doesn't ship the form.
    private async resolveDialogs(): Promise<EntityDialogService> {
        const { EntityDialogService: dialogService } = await import('@service-soft/ngx-entity/dialog');
        return this.injector.get(dialogService);
    }

    private async navigate(path: string): Promise<void> {
        if (this.router == undefined) {
            throw new Error('The entity table edits on pages, which needs the router of provideRouter.');
        }
        await this.router.navigate([path], { relativeTo: this.route });
    }
}