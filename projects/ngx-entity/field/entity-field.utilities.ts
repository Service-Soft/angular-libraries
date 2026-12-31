import { ArrayPropertyMetadata, CustomPropertyMetadata, OneOfPropertyMetadata, PropertyMetadata, StringPropertyMetadata } from '@service-soft/ngx-entity/entity';

import { EntityFieldKind } from './entity-field-kind.type';
import { EntityFieldLoader, EntityFieldLoaders } from './entity-field-loaders.model';

/**
 * Decides which field shows a property.
 */
export abstract class EntityFieldUtilities {
    /**
     * Resolves what loads the component of the field of a property: its own for a custom property, else the one of
     * its kind.
     * @param metadata - What the property says about itself.
     * @param loaders - The loaders of the kinds.
     * @returns The loader.
     * @throws {Error} For a oneOf, whose field is the one of its shape.
     */
    static resolveLoader<T>(metadata: PropertyMetadata<T>, loaders: EntityFieldLoaders): EntityFieldLoader {
        if (metadata.type === 'custom') {
            return metadata.component;
        }
        // the form lays it out with the field of the shape its value is, and the select of the shape.
        if (metadata.type === 'oneOf') {
            throw new Error('A oneOf property has no field of its own: an ngx-entity-form shows the field of its shape.');
        }
        return loaders[this.resolveKind(metadata)];
    }

    /**
     * Resolves the kind of the field of a property: cards for an enum that shows segmented or as cards, a select for
     * any other enum, else by its type and display style. A custom property has a component of its own instead, and a
     * oneOf the field of its shape.
     * @param metadata - What the property says about itself.
     * @returns The kind.
     */
    static resolveKind<T>(metadata: Exclude<PropertyMetadata<T>, CustomPropertyMetadata<T> | OneOfPropertyMetadata<T>>): EntityFieldKind {
        switch (metadata.type) {
            case 'string': {
                return this.resolveStringKind(metadata);
            }
            case 'number': {
                // the decorator makes sure they have an enum.
                if (metadata.displayStyle === 'segmented' || metadata.displayStyle === 'cards') {
                    return 'cards';
                }
                if (metadata.enum != undefined || metadata.options != undefined || metadata.loadOptions != undefined) {
                    return 'select';
                }
                return metadata.displayStyle === 'slider' ? 'slider' : 'number';
            }
            case 'boolean': {
                return 'boolean';
            }
            case 'date': {
                return 'date';
            }
            case 'dateRange': {
                return 'dateRange';
            }
            case 'file': {
                return 'file';
            }
            // an inline object is laid out by the form, with a field for each of its properties.
            case 'object': {
                return 'select';
            }
            case 'array': {
                return this.resolveArrayKind(metadata);
            }
            case 'manyToOne':
            case 'belongsToOne': {
                return 'reference';
            }
            case 'oneToMany': {
                return 'hasMany';
            }
            case 'manyToMany': {
                return 'references';
            }
        }
    }

    private static resolveStringKind<T>(metadata: StringPropertyMetadata<T>): EntityFieldKind {
        if (metadata.password) {
            return 'password';
        }
        // the decorator makes sure they have an enum.
        if (metadata.displayStyle === 'segmented' || metadata.displayStyle === 'cards') {
            return 'cards';
        }
        // a searchable select, whatever its display style, as only a text it found can be the value
        if (metadata.enum != undefined || metadata.searchOptions != undefined) {
            return 'select';
        }
        switch (metadata.displayStyle) {
            case 'line': {
                return 'string';
            }
            case 'textarea': {
                return 'textarea';
            }
            case 'autocomplete': {
                // only an option is the value: a select the user searches by typing
                return metadata.restrictToOptions ? 'select' : 'autocomplete';
            }
            case 'dropdown': {
                return 'select';
            }
        }
    }

    private static resolveArrayKind<T>(metadata: ArrayPropertyMetadata<T>): EntityFieldKind {
        switch (metadata.items.type) {
            case 'string': {
                if (metadata.items.displayStyle === 'textarea') {
                    return 'textareaArray';
                }
                return metadata.items.enum != undefined || metadata.items.restrictToOptions ? 'multiSelect' : 'chips';
            }
            case 'number': {
                return metadata.items.enum == undefined ? 'chips' : 'multiSelect';
            }
            case 'date':
            case 'dateRange': {
                return 'dateArray';
            }
            case 'object':
            case 'oneOf': {
                return 'objectArray';
            }
        }
    }
}