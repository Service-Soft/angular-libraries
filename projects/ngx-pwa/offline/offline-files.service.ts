import { Service } from '@angular/core';

import { OfflineFile } from './offline-file.model';

// a database of its own, apart from the one of the offline cache, whose clearCache must not lose changes.
const DATABASE_NAME: string = 'ngx-pwa-offline-files';
const STORE_NAME: string = 'files';

/**
 * Keeps the files of requests made offline, like an upload, in IndexedDB until they are synced. The requests are kept
 * in localStorage, which only holds text, and is too small for files.
 */
@Service()
export class OfflineFilesService {
    private database: Promise<IDBDatabase> | undefined;

    /**
     * Keeps a file under a key.
     * @param key - What it is kept under.
     * @param file - The file.
     * @throws {Error} When the browser has no IndexedDB, or refuses it, like for a page whose site data is blocked.
     */
    async save(key: string, file: Blob): Promise<void> {
        // its bytes and type rather than the Blob, which some browsers, like older versions of Safari, can't store.
        const kept: OfflineFile = { bytes: await file.arrayBuffer(), type: file.type };
        await this.request(this.getStore(await this.resolveDatabase(), 'readwrite').put(kept, key));
    }

    /**
     * Resolves the file kept under a key.
     * @param key - What it is kept under.
     * @returns The file, or undefined when none is.
     */
    async resolve(key: string): Promise<Blob | undefined> {
        const kept: unknown = await this.request(this.getStore(await this.resolveDatabase(), 'readonly').get(key));
        return this.isOfflineFile(kept) ? new Blob([kept.bytes], { type: kept.type }) : undefined;
    }

    /**
     * Deletes the files kept under keys, like once their request is synced or discarded.
     * @param keys - What they are kept under.
     */
    async delete(keys: string[]): Promise<void> {
        if (keys.length === 0) {
            return;
        }
        const store: IDBObjectStore = this.getStore(await this.resolveDatabase(), 'readwrite');
        await Promise.all(keys.map(async key => await this.request(store.delete(key))));
    }

    // by its tag rather than instanceof, which fails for bytes an IndexedDB of another realm cloned, like the one of the
    // tests in Node.
    private isOfflineFile(value: unknown): value is OfflineFile {
        return typeof value === 'object' && value != undefined
            && Object.prototype.toString.call(Reflect.get(value, 'bytes')) === '[object ArrayBuffer]'
            && typeof Reflect.get(value, 'type') === 'string';
    }

    private getStore(database: IDBDatabase, mode: IDBTransactionMode): IDBObjectStore {
        return database.transaction(STORE_NAME, mode).objectStore(STORE_NAME);
    }

    // opened once and kept open. A failed opening is tried again the next time.
    private async resolveDatabase(): Promise<IDBDatabase> {
        this.database ??= this.openDatabase();
        try {
            return await this.database;
        }
        catch (error) {
            this.database = undefined;
            throw error;
        }
    }

    private async openDatabase(): Promise<IDBDatabase> {
        if (typeof indexedDB === 'undefined') {
            throw new TypeError('Files can only be kept offline in a browser with IndexedDB.');
        }
        const opening: IDBOpenDBRequest = indexedDB.open(DATABASE_NAME, 1);
        opening.addEventListener('upgradeneeded', () => opening.result.createObjectStore(STORE_NAME));
        return await this.request(opening);
    }

    private async request<T>(request: IDBRequest<T>): Promise<T> {
        return await new Promise((resolve, reject) => {
            request.addEventListener('success', () => resolve(request.result));
            request.addEventListener('error', () => reject(request.error ?? new Error('IndexedDB refused the request.')));
        });
    }
}