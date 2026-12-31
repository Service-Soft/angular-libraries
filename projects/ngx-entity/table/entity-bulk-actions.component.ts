import { Component, computed, ErrorHandler, inject, Injector, input, InputSignal, output, OutputEmitterRef, runInInjectionContext, Signal, signal, WritableSignal } from '@angular/core';
import { EntityActionConfirm, EntityUtilities } from '@service-soft/ngx-entity/entity';
import { ButtonComponent } from '@service-soft/ui/button';
import type { ConfirmDialogData } from '@service-soft/ui/dialog';
import { IconComponent } from '@service-soft/ui/icon';
import { MenuComponent, MenuItemColor, MenuItemComponent, MenuTriggerDirective } from '@service-soft/ui/menu';

import { EntityBulkAction } from './entity-bulk-action.model';
import { EntityTableConfig } from './entity-table-config.model';
import { ENTITY_TABLE_CONFIG } from './entity-table-config.provider';

/**
 * An action with the selected entities, with the ones it applies to and how its item shows.
 */
type BulkActionView<T> = {
    /**
     * The action.
     */
    action: EntityBulkAction<T>,
    /**
     * The selected entities it applies to, which it is done with.
     */
    entities: T[],
    /**
     * The color of its item.
     */
    color: MenuItemColor,
    /**
     * Whether its item can't be chosen, as it applies to none of the selected entities.
     */
    disabled: boolean
};

/**
 * The menu above ngx-entity-table of what can be done with the selected entities, behind a button that waits for a
 * selection. It runs an action with its question, and tells the table once it ran.
 */
@Component({
    selector: 'ngx-entity-bulk-actions',
    templateUrl: './entity-bulk-actions.component.html',
    imports: [ButtonComponent, IconComponent, MenuComponent, MenuItemComponent, MenuTriggerDirective],
    host: { class: 'contents' }
})
export class EntityBulkActionsComponent<T> {
    private readonly injector: Injector = inject(Injector);

    /**
     * The actions.
     */
    readonly actions: InputSignal<EntityBulkAction<T>[]> = input.required<EntityBulkAction<T>[]>();

    /**
     * The selected entities.
     */
    readonly selected: InputSignal<T[]> = input.required<T[]>();

    /**
     * Emits once an action ran, also when it failed after changing some of the entities.
     */
    readonly ran: OutputEmitterRef<void> = output<void>();

    /**
     * The texts of the button and the questions.
     */
    protected readonly labels: EntityTableConfig = inject(ENTITY_TABLE_CONFIG);

    /**
     * The items of the menu, with the selected entities each applies to.
     */
    protected readonly views: Signal<BulkActionView<T>[]> = computed(() => {
        const selected: T[] = this.selected();
        return this.actions().map(action => {
            const entities: T[] = selected.filter(
                entity => EntityUtilities.resolveCondition(action.appliesTo ?? true, entity, this.injector)
            );
            return { action, entities, color: action.color ?? 'neutral', disabled: entities.length === 0 };
        });
    });

    /**
     * Whether an action runs, which the button of the menu shows.
     */
    protected readonly running: WritableSignal<boolean> = signal(false);

    /**
     * Does an action with the selected entities it applies to, after its question. An error goes to the ErrorHandler;
     * a question stays open after it, so the user tries again or cancels.
     * @param view - The item of the action.
     */
    protected async run(view: BulkActionView<T>): Promise<void> {
        const { action, entities } = view;
        let ran: boolean = false;
        // the button shows that it runs, not that it asks: a question shows that itself
        const run: () => Promise<void> = async () => {
            ran = true;
            this.running.set(true);
            try {
                await runInInjectionContext(this.injector, () => action.run(entities));
            }
            finally {
                this.running.set(false);
            }
        };
        try {
            const given: EntityBulkAction<T>['confirm'] = action.confirm;
            const confirm: EntityActionConfirm | undefined = typeof given === 'function'
                ? runInInjectionContext(this.injector, () => given(entities))
                : given;
            await (confirm == undefined ? run() : this.confirm(action, confirm, run));
        }
        catch (error) {
            this.injector.get(ErrorHandler).handleError(error);
        }
        // also after an error, as some of the entities may have changed before it.
        if (ran) {
            this.ran.emit();
        }
    }

    // the dialogs of ui are loaded when they are first used. The question runs the action itself, with a spinner in its
    // button, and stays open when it fails.
    private async confirm(action: EntityBulkAction<T>, confirm: EntityActionConfirm, run: () => Promise<void>): Promise<void> {
        const { DialogService: dialogService, ConfirmDialogComponent: confirmDialog } = await import('@service-soft/ui/dialog');
        const data: ConfirmDialogData = {
            title: confirm.title,
            paragraphs: confirm.paragraphs ?? [],
            confirmButtonLabel: action.label,
            cancelButtonLabel: confirm.cancelLabel ?? this.labels.bulkCancelLabel,
            confirmButtonColor: confirm.color,
            confirmation: confirm.confirmation,
            run
        };
        await this.injector.get(dialogService).open<boolean>(confirmDialog, data).closed;
    }
}