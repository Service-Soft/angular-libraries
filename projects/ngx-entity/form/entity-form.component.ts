import { afterEveryRender, afterNextRender, booleanAttribute, Component, computed, DestroyRef, ElementRef, ErrorHandler, inject, Injector, input, InputSignal, InputSignalWithTransform, linkedSignal, LOCALE_ID, model, ModelSignal, output, OutputEmitterRef, PendingTasks, resource, ResourceRef, runInInjectionContext, signal, Signal, WritableSignal } from '@angular/core';
import { EntityClass, EntityProperty, EntityTextUtilities, EntityUtilities, ResolvedOneOfShape } from '@service-soft/ngx-entity/entity';
import { ENTITY_ARRAY_FIELD_CONFIG, ENTITY_FORM_COMPONENT, EntityArrayFieldConfig } from '@service-soft/ngx-entity/field-base';
import { TabComponent, TabsComponent } from '@service-soft/ui/tabs';
import { ValidationProblem } from 'zibri-contract';

import { EntityFormChange } from './entity-form-change.model';
import { EntityFormConfig } from './entity-form-config.model';
import { ENTITY_FORM_CONFIG } from './entity-form-config.provider';
import { EntityFormConflictParams } from './entity-form-conflict-params.model';
import { EntityFormConflictView } from './entity-form-conflict-view.model';
import { EntityFormConflict } from './entity-form-conflict.model';
import { EntityFormField, EntityFormRow, EntityFormTab } from './entity-form-layout.model';
import { EntityFormMode } from './entity-form-mode.type';
import { EntityFormOneOf } from './entity-form-one-of.model';
import { EntityFormProblemsComponent } from './entity-form-problems.component';
import { EntityFormRowsComponent } from './entity-form-rows.component';
import { EntityFormRuleProblem } from './entity-form-rule-problem.model';
import { EntityFormUtilities } from './entity-form.utilities';

/**
 * An element whose value the browser checks.
 */
type FormControlElement = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

// the elements of the fields the browser checks. The input of the rules of the entity is invalid because of them.
const CONTROLS: string = 'input:not([data-entity-form-rules]), select, textarea';

/**
 * The fields of an entity, laid out by the decorators of its class: a grid of 12 columns, with rows and tabs from the
 * positions of the properties. Bind the values two-way with [(value)], and put it inside a ui-form with the button that
 * saves, which only submits while every field is valid. Give it the problems the server answered, which show at their
 * fields until the user changes them, and the values someone else saved meanwhile where the user changed them as well,
 * which show at their fields with a button that takes them. An invalid field on a tab that isn't shown opens its tab when the form is
 * submitted. A field may replace the whole entity, like with the one the server answered after undoing a change set,
 * which (replaced) emits.
 */
@Component({
    selector: 'ngx-entity-form',
    templateUrl: './entity-form.component.html',
    imports: [TabsComponent, TabComponent, EntityFormRowsComponent, EntityFormProblemsComponent],
    // a field that shows the fields of an object in a dialog, like an item of an array, gets the form from here: an
    // import of the form would be a cycle of entry points. A factory, since the class isn't defined yet.
    providers: [{ provide: ENTITY_FORM_COMPONENT, useFactory: () => EntityFormComponent }],
    host: { class: 'block' }
})
export class EntityFormComponent<T extends object> {
    private readonly config: EntityFormConfig = inject(ENTITY_FORM_CONFIG);

    private readonly injector: Injector = inject(Injector);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly pendingTasks: PendingTasks = inject(PendingTasks);

    // what the change of a property still waits for, by its key, which a later change of the property drops.
    private readonly pendingChanges: Map<string, Promise<unknown>> = new Map();

    // the texts of booleans, like the tables of the fields have them.
    private readonly textLabels: EntityArrayFieldConfig = inject(ENTITY_ARRAY_FIELD_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    // whether the first invalid field of the current submit was handled already.
    private handlingInvalid: boolean = false;

    // the values the user gave the shapes of each oneOf, by its path and the name of the shape, which come back when
    // the user switches back to one.
    private readonly shapeValues: Map<string, Map<string, unknown>> = new Map();

    /**
     * The class of the entity.
     */
    readonly entity: InputSignal<EntityClass<T>> = input.required<EntityClass<T>>();

    /**
     * Whether the form creates an entity or edits one, which decides the fields it leaves out.
     */
    readonly mode: InputSignal<EntityFormMode> = input<EntityFormMode>('create');

    /**
     * Whether every field shows its value without letting the user change it, like for a user who may only read the
     * entity.
     */
    readonly readonly: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * The properties the form leaves out, by their keys, like ones a page of your own shows elsewhere. Their values stay
     * as they are.
     */
    readonly omit: InputSignal<string[]> = input<string[]>([]);

    /**
     * The problems of the values the server refused, like the problems of zibri's error response.
     */
    readonly problems: InputSignal<ValidationProblem[]> = input<ValidationProblem[]>([]);

    /**
     * The values someone else saved meanwhile where the user changed them as well, like ngx-entity-editor finds them
     * when the entity it edits changes on the server. Each shows at its field, as a text, with a button that takes it.
     */
    readonly conflicts: InputSignal<EntityFormConflict<T>[]> = input<EntityFormConflict<T>[]>([]);

    /**
     * The values. The user changes them, bind them with [(value)].
     */
    readonly value: ModelSignal<Partial<T>> = model.required<Partial<T>>();

    /**
     * Emits the entity a field replaced the values with, like the one the server answered after undoing a change set,
     * which the form shows from then on. It is what the server has now: compare the values with it, not with the entity
     * the form started with, to know what the user changed.
     */
    readonly replaced: OutputEmitterRef<Partial<T>> = output<Partial<T>>();

    /**
     * The tabs of the form, with their rows and fields.
     */
    protected readonly tabs: Signal<EntityFormTab<T>[]> = computed(() => {
        const omit: string[] = this.omit();
        const properties: EntityProperty<T>[] = EntityUtilities.resolveProperties(this.entity()).filter(({ key }) => !omit.includes(key));
        return EntityFormUtilities.resolveTabs(properties, this.mode(), this.value(), this.injector, this.config.tabLabel, this.readonly());
    });

    /**
     * The value of the tab that shows, undefined for the first.
     */
    protected readonly selectedTab: WritableSignal<string | undefined> = signal(undefined);

    /**
     * The problems that still show, until the user changes their value.
     */
    private readonly openProblems: WritableSignal<ValidationProblem[]> = linkedSignal(() => this.problems());

    /**
     * The message of the problem of each property, by its key.
     */
    protected readonly problemMessages: Signal<Partial<Record<string, string>>> = computed(() => {
        const ruled: [string, string][] = this.ruleProblems()
            .flatMap(({ property, message }) => property == undefined ? [] : [[property, message]]);
        const served: [string, string][] = this.openProblems().map(problem => [problem.key, problem.message]);
        return { ...Object.fromEntries(ruled), ...Object.fromEntries(served) };
    });

    // whether every input is valid, apart from the ones a rule of the entity put a problem at: only then the rules run,
    // which get an entity whose properties are all valid.
    private readonly fieldsValid: WritableSignal<boolean> = signal(false);

    // whether a field that needs a value has none: the dom can't say so for a field that isn't rendered yet, like one
    // whose component still loads, or for one of its own without an input that is required.
    private readonly missesValue: Signal<boolean> = computed(() => {
        const value: Partial<T> = this.value();
        return this.tabs().some(tab => this.hasFieldWithoutValue(tab.rows, value));
    });

    /**
     * What the rules of the class find wrong with the entity, and those of the classes of the objects of its arrays that
     * show as rows with them, while its fields are valid.
     */
    private readonly ruleProblems: Signal<EntityFormRuleProblem[]> = computed(() => {
        // the browser found every value valid and every field that needs one has it, so the entity has all it needs.
        if (!this.fieldsValid() || this.missesValue() || this.readonly()) {
            return [];
        }
        const value: Partial<T> = this.value();
        const own: EntityFormRuleProblem[] = EntityUtilities.validateEntity(this.entity(), value as T, this.injector)
            .map(({ property, message }) => ({ property, message }));
        // a locked field shows something else than the value, like a pseudonym, which the user can't change, and the
        // server checks the rules with the value itself.
        const locked: string[] = this.tabs().flatMap(tab => this.findLockedKeys(tab.rows));
        return [...own, ...EntityFormUtilities.resolveItemProblems(this.entity(), value, this.injector)]
            .filter(({ property }) => property == undefined || !locked.some(key => property === key || property.startsWith(`${key}.`)));
    });

    /**
     * Whether a rule finds a problem of the entity as a whole, which the browser doesn't submit with.
     */
    protected readonly hasRuleEntityProblem: Signal<boolean> = computed(() => {
        return this.ruleProblems().some(({ property }) => property == undefined);
    });

    // the keys of the values of every field, those of inline objects included.
    private readonly fieldKeys: Signal<Set<string>> = computed(() => new Set(this.tabs().flatMap(tab => this.findFieldKeys(tab.rows))));

    /**
     * The problems of the entity as a whole: the ones its rules find without a property, and the ones of the server
     * that no field shows.
     */
    protected readonly entityProblems: Signal<string[]> = computed(() => {
        const keys: Set<string> = this.fieldKeys();
        const ruled: string[] = this.ruleProblems()
            .filter(({ property }) => property == undefined)
            .map(({ message }) => message);
        const served: string[] = this.openProblems()
            .filter(({ key }) => !keys.has(key))
            .map(({ message }) => message);
        return [...ruled, ...served];
    });

    // a field whose options load, like a select of users, shows the label of the value, which waits for them. They
    // load again only when the values saved meanwhile change, not with every change the user makes.
    private readonly conflictParams: Signal<EntityFormConflictParams<T>> = computed(() => {
        return { entity: this.entity(), conflicts: this.conflicts() };
    }, { equal: (a, b) => a.entity === b.entity && EntityUtilities.isEqual(a.conflicts, b.conflicts) });

    private readonly conflictTexts: ResourceRef<Partial<Record<string, string>> | undefined> = resource({
        params: this.conflictParams,
        loader: async ({ params }) => {
            const texts: [string, string][] = await Promise.all(params.conflicts.map(async (conflict): Promise<[string, string]> => {
                return [conflict.key, await this.resolveConflictText(params.entity, conflict)];
            }));
            return Object.fromEntries(texts);
        }
    });

    // the texts stay while the next ones load, so a note doesn't go and come back.
    private readonly loadedConflictTexts: Signal<Partial<Record<string, string>>> = linkedSignal<
        Partial<Record<string, string>> | undefined,
        Partial<Record<string, string>>
    >({
        source: () => this.conflictTexts.hasValue() ? this.conflictTexts.value() : undefined,
        computation: (texts, previous) => texts ?? previous?.value ?? {}
    });

    /**
     * The values someone else saved meanwhile, by their keys, once their texts are there.
     */
    protected readonly conflictViews: Signal<Partial<Record<string, EntityFormConflictView>>> = computed(() => {
        const texts: Partial<Record<string, string>> = this.loadedConflictTexts();
        return Object.fromEntries(this.conflicts().flatMap(({ key, value }) => {
            const text: string | undefined = texts[key];
            return text == undefined ? [] : [[key, { value, text }]];
        }));
    });

    private readonly element: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    constructor() {
        const element: HTMLElement = this.element;
        // invalid doesn't bubble, so it can only be seen while capturing.
        const openTab: (event: Event) => void = event => this.openTabOfInvalid(event);
        element.addEventListener('invalid', openTab, { capture: true });
        inject(DestroyRef).onDestroy(() => element.removeEventListener('invalid', openTab, { capture: true }));
        // the fields check their values in the dom, after it rendered them.
        afterEveryRender(() => this.fieldsValid.set(this.resolveFieldsValid()));
    }

    /**
     * Gets the value of a tab.
     * @param tab - The tab.
     * @returns Its value.
     */
    protected getTabValue(tab: EntityFormTab<T>): string {
        return `tab-${tab.tab}`;
    }

    /**
     * Takes a value the user changed, and drops the problem of its property.
     * @param change - The property and its new value.
     */
    protected change(change: EntityFormChange): void {
        // an optional object the user emptied again is sent as missing, not as an object without its required values.
        const previous: Partial<T> = this.value();
        const values: Partial<T> = EntityUtilities.resolveWithValueAtPath(previous, change.key, change.value);
        // the property of the entity the user changed may change others, like a total, or once the server answered. A value
        // inside it, like the one of a row at lines.0.debit, changes the property as well.
        const [property = change.key]: string[] = change.key.split('.');
        const changeOthers: ((values: Partial<T>, previous: Partial<T>) => Partial<T> | Promise<Partial<T>>) | undefined
            = EntityUtilities.findProperty(this.entity(), property)?.metadata.change;
        const others: Partial<T> | Promise<Partial<T>> = changeOthers == undefined
            ? {}
            : runInInjectionContext(this.injector, () => changeOthers(values, previous));
        // a change of the property drops what an earlier one still waits for, which would undo it.
        this.pendingChanges.delete(property);
        if (others instanceof Promise) {
            this.pendingChanges.set(property, others);
            void this.applyPendingChange(property, others);
        }
        this.applyValues(others instanceof Promise ? values : { ...values, ...others });
        // a problem of the entity as a whole may be gone with any change, so it goes as well. So do the ones of the values
        // in the changed one, like those of the objects of an array that lost one, whose indexes moved.
        this.openProblems.update(problems => problems.filter(({ key }) => {
            return key !== change.key && !key.startsWith(`${change.key}.`) && this.fieldKeys().has(key);
        }));
    }

    private async applyPendingChange(key: string, pending: Promise<Partial<T>>): Promise<void> {
        // the app is stable once it resolved, like a test waiting for the values, or the server rendering the form.
        const done: () => void = this.pendingTasks.add();
        try {
            const others: Partial<T> = await pending;
            if (this.pendingChanges.get(key) === pending) {
                // merged into the values as they are by now, which the user may have changed meanwhile.
                this.applyValues({ ...this.value(), ...others });
            }
        }
        catch (error) {
            if (this.pendingChanges.get(key) === pending) {
                this.errorHandler.handleError(error);
            }
        }
        finally {
            if (this.pendingChanges.get(key) === pending) {
                this.pendingChanges.delete(key);
            }
            done();
        }
    }

    private applyValues(changed: Partial<T>): void {
        const switched: Partial<T> = this.resolveSwitchedShapes(this.value(), changed);
        this.value.set(EntityUtilities.resolveWithoutEmptyObjects(this.entity(), switched, this.injector));
    }

    // the field of a relation edits its joinColumn, and shows the other entity, which the entity saved meanwhile has.
    private async resolveConflictText(entity: EntityClass<T>, conflict: EntityFormConflict<T>): Promise<string> {
        const { key, value, entity: saved } = conflict;
        const properties: EntityProperty<T>[] = EntityUtilities.resolveProperties(entity);
        const relation: EntityProperty<T> | undefined = properties.find(({ metadata }) => {
            return EntityUtilities.isToOneRelation(metadata) && metadata.joinColumn === key;
        });
        if (relation != undefined) {
            const related: unknown = Reflect.get(saved, relation.key);
            return EntityTextUtilities.resolveText(relation.metadata, related, saved, this.textLabels, this.locale, this.injector);
        }
        const property: EntityProperty<T> | undefined = properties.find(candidate => candidate.key === key);
        return property == undefined
            ? ''
            : await EntityTextUtilities.resolveLoadedText(property.metadata, value, saved, this.textLabels, this.locale, this.injector);
    }

    private resolveFieldsValid(): boolean {
        const ruled: string[] = this.ruleProblems().flatMap(({ property }) => property == undefined ? [] : [property]);
        const controls: FormControlElement[] = Array.from(this.element.querySelectorAll<FormControlElement>(CONTROLS));
        return controls
            .filter(control => {
                const key: string | undefined = control.closest<HTMLElement>('[data-entity-form-key]')?.dataset['entityFormKey'];
                return key == undefined || !ruled.some(property => key === property || key.startsWith(`${property}.`));
            })
            .every(control => !control.willValidate || control.validity.valid);
    }

    private hasFieldWithoutValue(rows: EntityFormRow<object>[], value: Partial<T>): boolean {
        return rows.some(row => row.fields.some(field => {
            return (field.required && EntityUtilities.getValueAtPath(value, field.valueKey) === undefined)
                || this.hasFieldWithoutValue(this.findNestedRows(field), value);
        }));
    }

    // an object of an array shows the problems of its own as a whole, at its path.
    private findFieldKeys(rows: EntityFormRow<object>[]): string[] {
        return rows.flatMap(row => row.fields.flatMap(field => [
            field.valueKey,
            ...field.array?.items.map(item => item.path) ?? [],
            ...this.findFieldKeys(this.findNestedRows(field))
        ]));
    }

    // the keys of the values of the locked fields, also inside inline objects and the objects of arrays.
    private findLockedKeys(rows: EntityFormRow<object>[]): string[] {
        return rows.flatMap(row => row.fields.flatMap(field => field.locked
            ? [field.valueKey]
            : this.findLockedKeys(this.findNestedRows(field))));
    }

    // the rows of the fields of an inline object, or of the objects of an array that shows them as rows.
    private findNestedRows(field: EntityFormField<object>): EntityFormRow<object>[] {
        return [...field.rows ?? [], ...field.array?.items.flatMap(item => item.rows) ?? []];
    }

    // a oneOf whose shape changed starts with the value it had in the new shape before, else with its default: the one
    // of the old shape would be of another type. Without a shape left, zibri's { shape, value } is left out.
    private resolveSwitchedShapes(before: Partial<T>, after: Partial<T>): Partial<T> {
        const previous: Map<string, EntityFormOneOf> = new Map(EntityFormUtilities.findOneOfs(this.entity(), before)
            .map(oneOf => [oneOf.path, oneOf]));
        let result: Partial<T> = after;
        for (const { path, metadata, shape } of EntityFormUtilities.findOneOfs(this.entity(), after)) {
            const old: ResolvedOneOfShape<object> | undefined = previous.get(path)?.shape;
            if (!previous.has(path) || old?.name === shape?.name) {
                continue;
            }
            const remembered: Map<string, unknown> = this.shapeValues.get(path) ?? new Map<string, unknown>();
            this.shapeValues.set(path, remembered);
            if (old != undefined) {
                remembered.set(old.name, old.value);
            }
            if (shape == undefined) {
                result = EntityUtilities.resolveWithValueAtPath(result, path, undefined);
                continue;
            }
            const value: unknown = remembered.has(shape.name)
                ? remembered.get(shape.name)
                : EntityUtilities.resolveDefaultValue(shape.metadata, this.injector);
            const shaped: unknown = metadata.shape == undefined ? { shape: shape.name, value } : value;
            result = EntityUtilities.resolveWithValueAtPath(result, path, shaped);
        }
        return result;
    }

    /**
     * Takes the entity a field replaced the values with, and emits it.
     * @param entity - The entity, as json like the server answers it.
     */
    protected replace(entity: Partial<T>): void {
        // the json of a server, like the service makes an entity of it: with dates, without passwords.
        const values: Partial<T> = EntityUtilities.resolveFromJson<Partial<T>>(this.entity(), entity);
        this.value.set(values);
        // the problems were the ones of values that are gone now, and so are the values of other shapes.
        this.openProblems.set([]);
        this.shapeValues.clear();
        this.replaced.emit(values);
    }

    // the browser can't focus an invalid field on a hidden tab, so ui-form's focus doesn't reach it: the first one of a
    // submit opens its tab and gets focus once it shows.
    private openTabOfInvalid(event: Event): void {
        const target: EventTarget | null = event.target;
        if (this.handlingInvalid || !(target instanceof HTMLElement)) {
            return;
        }
        // the browser fires invalid for every invalid field of a submit at once, in the order of the page: only the
        // first decides. Not a microtask, which the browser runs between them.
        this.handlingInvalid = true;
        setTimeout(() => this.handlingInvalid = false);
        const tab: string | undefined = target.closest<HTMLElement>('[data-entity-form-tab]')?.dataset['entityFormTab'];
        const firstTab: EntityFormTab<T> | undefined = this.tabs()[0];
        const shownTab: string | undefined = this.selectedTab() ?? (firstTab == undefined ? undefined : this.getTabValue(firstTab));
        if (tab == undefined || tab === shownTab) {
            return;
        }
        this.selectedTab.set(tab);
        afterNextRender(() => target.focus(), { injector: this.injector });
    }
}