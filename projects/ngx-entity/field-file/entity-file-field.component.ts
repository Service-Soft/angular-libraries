import { Component, computed, Signal } from '@angular/core';
import { EntityFile, FilePropertyMetadata, FileSize, PropertyMetadata } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { InputFileComponent, InputFileValue } from '@service-soft/ui/input-file';

// the bytes of each unit of a FileSize, like zibri counts them.
const BYTES_PER_UNIT: Record<string, number> = { b: 1, kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3 };

/**
 * The field of a file property: the button that chooses a file, and the file it has, with a preview of an image, which
 * the user can remove. It checks the type and the size of a chosen file, by the allowedMimeTypes and the maxSize of the
 * property. A removed file is null, which saving sends to remove it on the server.
 */
@Component({
    selector: 'ngx-entity-file-field',
    templateUrl: './entity-file-field.component.html',
    imports: [InputFileComponent],
    host: { class: 'contents' }
})
export class EntityFileFieldComponent<T extends object> extends BaseEntityFieldDirective<T, EntityFile | null> {
    /**
     * What the file property says about itself.
     */
    protected readonly metadata: Signal<FilePropertyMetadata<T>> = computed(() => {
        const metadata: PropertyMetadata<T> = this.property().metadata;
        if (metadata.type !== 'file') {
            throw this.resolveKindError('file');
        }
        return metadata;
    });

    /**
     * The types of files the input takes, undefined for any.
     */
    protected readonly accept: Signal<string | undefined> = computed(() => {
        const types: string[] | 'all' = this.metadata().allowedMimeTypes;
        return types === 'all' ? undefined : types.join(',');
    });

    /**
     * The largest size of a chosen file, in bytes.
     */
    protected readonly maxSize: Signal<number | undefined> = computed(() => {
        const size: FileSize | undefined = this.metadata().maxSize;
        return size == undefined ? undefined : this.resolveBytes(size);
    });

    /**
     * The file as the input lists it: a chosen one as it is, the one of the server by its name, url, type and size.
     */
    protected readonly files: Signal<InputFileValue[]> = computed(() => {
        const file: EntityFile | null | undefined = this.value();
        if (file == undefined) {
            return [];
        }
        // the url is what shows the preview of an image. A file kept offline has none yet.
        return file instanceof File ? [file] : [{ name: file.name, url: file.url ?? '', mimeType: file.mimeType, size: file.size }];
    });

    /**
     * Takes the files of the input: a chosen file, the one of the server it kept, or null once the user removed it.
     * @param files - The files of the input, at most one.
     */
    protected change(files: InputFileValue[]): void {
        const [file] = files;
        if (file == undefined) {
            // eslint-disable-next-line unicorn/no-null -- zibri removes the file of a multipart field that is empty, which null is
            this.value.set(null);
            return;
        }
        if (file instanceof File) {
            this.value.set(file);
        }
        // the one of the server stays as it was, so it is no change
    }

    private resolveBytes(size: FileSize): number {
        const [, amount, unit = 'b'] = /^([\d.]+)(gb|mb|kb|b)$/.exec(size) ?? [];
        return Number(amount) * (BYTES_PER_UNIT[unit] ?? 1);
    }
}