import { Component, computed, inject, Injector, input, InputSignal, runInInjectionContext, Signal, signal, WritableSignal } from '@angular/core';
import { faEllipsisVertical } from '@fortawesome/free-solid-svg-icons/faEllipsisVertical';
import type { EntityActionService } from '@service-soft/ngx-entity/action';
import { EntityAction, EntityUtilities } from '@service-soft/ngx-entity/entity';
import { ButtonComponent } from '@service-soft/ui/button';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';
import { MenuComponent, MenuItemComponent, MenuTriggerDirective } from '@service-soft/ui/menu';

import { EntityRowActionsHost } from './entity-row-actions-host.model';
import { ENTITY_ROW_ACTIONS_HOST } from './entity-row-actions-host.provider';
import { EntityTableConfig } from './entity-table-config.model';
import { ENTITY_TABLE_CONFIG } from './entity-table-config.provider';

/**
 * An action of a row, with whether it can be done and the texts of its button.
 */
type RowActionView<T> = {
    /**
     * The action.
     */
    action: EntityAction<T>,
    /**
     * Whether it runs, which its button shows.
     */
    running: boolean,
    /**
     * Whether its button waits for another action of the row to finish, or can't be used, as enabled says.
     */
    disabled: boolean,
    /**
     * The text of its button.
     */
    label: string,
    /**
     * The name of its button for screen readers.
     */
    name: string,
    /**
     * The icon its button shows in place of the label, if it has one.
     */
    icon: IconDefinition | undefined
};

/**
 * The buttons of actions of an entity, which run them with their form and their question, for the template of the
 * actions of a row of ngx-entity-table:
 * `<ng-template #actions let-user><ngx-entity-row-actions [actions]="userActions" [row]="user" /></ng-template>`.
 * One or two actions are buttons, which show their icon in place of their label when they have one; three or more are
 * the items of a menu behind one button, so a row stays narrow. There they are named with the first value of the row for screen
 * readers, and the table loads its page again after one with `after` ran. Buttons of your own go next to them.
 */
@Component({
    selector: 'ngx-entity-row-actions',
    templateUrl: './entity-row-actions.component.html',
    imports: [ButtonComponent, IconComponent, MenuComponent, MenuItemComponent, MenuTriggerDirective],
    host: { class: 'contents' }
})
export class EntityRowActionsComponent<T> {
    private readonly injector: Injector = inject(Injector);

    private readonly host: EntityRowActionsHost | undefined = inject(ENTITY_ROW_ACTIONS_HOST, { optional: true }) ?? undefined;

    private readonly config: EntityTableConfig = inject(ENTITY_TABLE_CONFIG);

    /**
     * The actions.
     */
    readonly actions: InputSignal<EntityAction<T>[]> = input.required<EntityAction<T>[]>();

    /**
     * The entity of the row.
     */
    readonly row: InputSignal<T> = input.required<T>();

    /**
     * What the names of the buttons end with, so the buttons of the rows can be told apart, like the name of the
     * entity. The first value of the row in ngx-entity-table by default.
     */
    readonly rowName: InputSignal<string | undefined> = input<string>();

    /**
     * The action that runs, whose button shows that it does, while the others wait for it.
     */
    protected readonly runningAction: WritableSignal<EntityAction<T> | undefined> = signal(undefined);

    /**
     * The icon of the button of the menu.
     */
    protected readonly menuIcon: IconDefinition = faEllipsisVertical;

    /**
     * Whether an action runs.
     */
    protected readonly running: Signal<boolean> = computed(() => this.runningAction() != undefined);

    /**
     * What the names of the buttons end with: rowName, or the first value of the row in ngx-entity-table.
     */
    private readonly shownRowName: Signal<string | undefined> = computed(() => this.rowName() ?? this.host?.resolveRowName(this.row()));

    /**
     * The actions, each with whether it can be done and the texts of its button.
     */
    protected readonly views: Signal<RowActionView<T>[]> = computed(() => {
        const row: T = this.row();
        const rowName: string | undefined = this.shownRowName();
        const runningAction: EntityAction<T> | undefined = this.runningAction();
        return this.actions()
            .filter(action => EntityUtilities.resolveCondition(action.shown ?? true, row, this.injector))
            .map(action => {
                const label: string = EntityUtilities.resolveActionLabel(action.label, row, this.injector);
                const enabled: boolean = EntityUtilities.resolveCondition(action.enabled ?? true, row, this.injector);
                return {
                    action,
                    running: action === runningAction,
                    disabled: !enabled || (runningAction != undefined && action !== runningAction),
                    label,
                    name: this.resolveActionName(action, row) ?? this.resolveName(label, rowName),
                    icon: action.icon
                };
            });
    });

    /**
     * Whether the actions are the items of a menu, as there are three or more.
     */
    // two buttons take hardly more room than the button of a menu, and are one click less
    protected readonly inMenu: Signal<boolean> = computed(() => this.views().length > 2);

    /**
     * What screen readers call the button of the menu.
     */
    protected readonly menuName: Signal<string> = computed(() => this.resolveName(this.config.rowActionsLabel, this.shownRowName()));

    /**
     * Runs an action, after its form and its question, and has the table load its page again once one with `after` ran.
     * @param action - The action.
     */
    protected async run(action: EntityAction<T>): Promise<void> {
        this.runningAction.set(action);
        try {
            if (await (await this.resolveActionService()).run(action, this.row()) && action.after != undefined) {
                this.host?.reload();
            }
        }
        finally {
            this.runningAction.set(undefined);
        }
    }

    private resolveActionName(action: EntityAction<T>, row: T): string | undefined {
        const name: ((entity: T) => string) | undefined = action.name;
        return name == undefined ? undefined : runInInjectionContext(this.injector, () => name(row));
    }

    private resolveName(label: string, rowName: string | undefined): string {
        return rowName == undefined ? label : $localize`:@@ngx-entity.table.rowActionLabel:${label}:label: ${rowName}:value:`;
    }

    // loaded when an action first runs, so a page whose actions aren't used doesn't ship the dialogs. One of its own,
    // whose dialogs and texts are the ones of the part of the app it is in.
    private async resolveActionService(): Promise<EntityActionService> {
        const { EntityActionService: actionService } = await import('@service-soft/ngx-entity/action');
        return Injector.create({ providers: [actionService], parent: this.injector }).get(actionService);
    }
}