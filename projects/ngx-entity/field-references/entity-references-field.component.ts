import { Component, computed, effect, ErrorHandler, inject, Injector, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { EntityUtilities, ManyToManyPropertyMetadata, PropertyMetadata } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { EntityService } from '@service-soft/ngx-entity/service';
import { InputOption } from '@service-soft/ui/input';
import { InputChipsComponent } from '@service-soft/ui/input-chips';
import { FilterConfig, FilterValue } from 'zibri-contract';

// how long the user has to stop typing before the field asks the server.
const SEARCH_DELAY: number = 300;

// how many entities the field offers at once.
const SEARCH_LIMIT: number = 20;

/**
 * The field of a relation to many entities through a join table, like the tags of an article: a chip for each chosen
 * entity, and an input that asks the service of the other entities for the ones whose label contains the typed text.
 * Its value is the chosen entities, which the service sends as their ids.
 */
@Component({
    selector: 'ngx-entity-references-field',
    templateUrl: './entity-references-field.component.html',
    imports: [InputChipsComponent],
    host: { class: 'contents' }
})
export class EntityReferencesFieldComponent<T extends object> extends BaseEntityFieldDirective<T, object[]> {
    private readonly injector: Injector = inject(Injector);

    /**
     * What the relation says about itself.
     */
    protected readonly metadata: Signal<ManyToManyPropertyMetadata<T>> = computed(() => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        if (metadata.type !== 'manyToMany') {
            throw this.resolveKindError('manyToMany');
        }
        return metadata;
    });

    /**
     * The service of the other entities.
     */
    private readonly service: Signal<EntityService<object>> = computed(() => {
        const service: unknown = this.injector.get(this.metadata().service());
        if (!(service instanceof EntityService)) {
            throw new TypeError(`The service of the relation "${this.property().key}" doesn't extend EntityService.`);
        }
        return service;
    });

    /**
     * The text the user typed, which the other entities are searched by.
     */
    protected readonly query: WritableSignal<string> = signal('');

    /**
     * The entities whose label contains the text.
     */
    private readonly found: ResourceRef<object[] | undefined> = resource({
        params: () => ({ query: this.query(), service: this.service(), label: this.metadata().label }),
        loader: async ({ params, abortSignal }) => {
            await new Promise(resolve => setTimeout(resolve, SEARCH_DELAY));
            if (abortSignal.aborted) {
                return [];
            }
            const filter: FilterValue<object, FilterConfig<object>> = {};
            if (params.query !== '') {
                Reflect.set(filter, params.label, params.query);
            }
            return (await params.service.resolvePage({ page: 1, limit: SEARCH_LIMIT, filter })).items;
        }
    });

    /**
     * The entities the field knows by their ids: the chosen ones, so their chips are named, and the ones that were found.
     */
    private readonly known: Signal<Map<string, object>> = computed(() => {
        const known: Map<string, object> = new Map();
        for (const entity of [...this.value() ?? [], ...this.found.value() ?? []]) {
            const id: string | undefined = this.service().findId(entity);
            if (id != undefined && !known.has(id)) {
                known.set(id, entity);
            }
        }
        return known;
    });

    /**
     * The options, by the ids of the entities, as the chips compare their values by identity.
     */
    protected readonly options: Signal<InputOption<string>[]> = computed(() => {
        return [...this.known()].map(([id, entity]) => {
            return { label: EntityUtilities.resolveRelationLabel(this.metadata(), entity), value: id };
        });
    });

    /**
     * The ids of the chosen entities.
     */
    protected readonly chosenIds: Signal<string[]> = computed(() => {
        return (this.value() ?? []).flatMap(entity => this.service().findId(entity) ?? []);
    });

    constructor() {
        super();
        // what couldn't be loaded goes where every other error goes, like a dialog of ngx-error-handling.
        const errorHandler: ErrorHandler = inject(ErrorHandler);
        effect(() => {
            const error: Error | undefined = this.found.error();
            if (error != undefined) {
                errorHandler.handleError(error);
            }
        });
    }

    /**
     * Takes the chosen ids as the entities they are of.
     * @param ids - The ids of the chips.
     */
    protected change(ids: string[]): void {
        const known: Map<string, object> = this.known();
        this.value.set(ids.flatMap(id => known.get(id) ?? []));
    }
}