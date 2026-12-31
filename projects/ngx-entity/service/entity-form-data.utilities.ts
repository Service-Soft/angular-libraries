import { EntityClass, EntityProperty, EntityUtilities } from '@service-soft/ngx-entity/entity';
import { FileReference } from 'zibri-contract';

/**
 * Builds the multipart bodies an entity with files is written with, the way zibri's CrudController reads them.
 */
export abstract class EntityFormDataUtilities {
    /**
     * Whether an entity has file properties, whose values are written in a multipart body.
     * @param entity - The class.
     * @returns True when it has one.
     */
    static hasFiles<T>(entity: EntityClass<T>): boolean {
        return EntityUtilities.resolveProperties(entity).some(({ metadata }) => metadata.type === 'file');
    }

    /**
     * Resolves the multipart body of values: a field for each value the values have, by the key of its property. A File
     * is a file part, and a file that is null an empty field, which removes it. A file of the server, a FileReference,
     * is left out, which keeps it. Objects and arrays are their json, dates their ISO string, everything else its text.
     * @param entity - The class.
     * @param values - The values to send.
     * @returns The body.
     */
    static resolveFormData<T>(entity: EntityClass<T>, values: Partial<T>): FormData {
        const formData: FormData = new FormData();
        const properties: Map<string, EntityProperty<T>> = new Map(
            EntityUtilities.resolveProperties(entity).map(property => [property.key, property])
        );
        for (const [key, value] of Object.entries(values)) {
            if (value === undefined) {
                continue;
            }
            const type: string | undefined = properties.get(key)?.metadata.type;
            if (type === 'file') {
                this.appendFile(formData, key, value);
            }
            else if (value === null) {
                // zibri reads an object or an array as json, so null is 'null' there. A text, number, date or boolean
                // has no null in a multipart body: zibri reads the empty text, which a number, date or boolean refuses.
                formData.append(key, type === 'object' || type === 'array' || type === 'oneOf' ? 'null' : '');
            }
            else {
                formData.append(key, this.resolveText(value));
            }
        }
        return formData;
    }

    /**
     * Resolves the values of a multipart body as json, like a change kept offline shows until it is synced: a File as
     * the FileReference the server answers, without a url yet.
     * @param values - The values to send.
     * @returns The values, each File as a FileReference.
     */
    static resolveJsonValues<T>(values: Partial<T>): Record<string, unknown> {
        return Object.fromEntries(Object.entries(values).map(([key, value]) => {
            const reference: FileReference | undefined = value instanceof File
                // eslint-disable-next-line unicorn/no-null -- the url of a FileReference is null while nothing serves it
                ? { name: value.name, mimeType: value.type, size: value.size, url: null }
                : undefined;
            return [key, reference ?? value];
        }));
    }

    private static appendFile(formData: FormData, key: string, value: unknown): void {
        if (value instanceof File) {
            formData.append(key, value, value.name);
        }
        else if (value === null) {
            formData.append(key, '');
        }
    }

    private static resolveText(value: unknown): string {
        if (value instanceof Date) {
            return value.toISOString();
        }
        const isPrimitive: boolean = typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';
        return isPrimitive ? String(value) : JSON.stringify(value);
    }
}