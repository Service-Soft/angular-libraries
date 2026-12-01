import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { FileMirrorShareLinkInputModel, FileMirrorShareLinkModel, MirroredFileConflictResolution, MirroredFileConflictResolutionInputModel, MirroredFileModel, PaginationResult } from 'zibri-contract';

import { WebDavConfig } from './web-dav-config.model';
import { WEB_DAV_CONFIG } from './web-dav-config.provider';

/**
 * Sends the requests of the file mirror routes at the fileMirrorBaseUrl of provideWebDavConfig: `GET /conflicts` for a
 * page of the mirrored files in conflict, `POST /conflicts/:mirroredFileId/resolution` to resolve one, `POST
 * /share-links` for the link of a path and `DELETE /share-links` to revoke it. It answers the models of zibri-contract,
 * with their dates as Date. It needs HttpClient, from provideHttpClient.
 */
@Service()
export class FileMirrorService {
    /**
     * Sends the requests.
     */
    protected readonly http: HttpClient = inject(HttpClient);

    private readonly config: WebDavConfig = inject(WEB_DAV_CONFIG);

    /**
     * Loads a page of the mirrored files of the tenant in conflict, the latest conflict first.
     * @param page - The page, counting from 1.
     * @param limit - How many files a page holds, at most 100.
     * @returns The files of the page, and how many there are.
     */
    async resolveConflictPage(page: number, limit: number): Promise<PaginationResult<MirroredFileModel>> {
        const result: PaginationResult<MirroredFileModel> = await firstValueFrom(this.http.get<PaginationResult<MirroredFileModel>>(
            this.resolveUrl('conflicts'),
            { params: { page, limit } }
        ));
        return { ...result, items: result.items.map(file => FileMirrorService.toMirroredFile(file)) };
    }

    /**
     * Resolves the conflict of a mirrored file: overwrites it with the last version mirrored, or stops mirroring it.
     * Rejects with the error of the request when the api refuses it, like with 400 for a file without a conflict or
     * 503 while the server can't be reached.
     * @param mirroredFileId - The id of the mirrored file.
     * @param resolution - How the conflict is resolved.
     */
    async resolveConflict(mirroredFileId: string, resolution: MirroredFileConflictResolution): Promise<void> {
        const input: MirroredFileConflictResolutionInputModel = { resolution };
        await firstValueFrom(this.http.post(this.resolveUrl('conflicts', mirroredFileId, 'resolution'), input));
    }

    /**
     * Loads the link Nextcloud shares a file or a folder by: the one created for the path before, or a new one.
     * Rejects with the error of the request when the api refuses it, like with 400 for a connection to another server
     * or 404 for a path that holds nothing.
     * @param input - The connection, the path, and the password and expiry of a link created.
     * @returns The link.
     */
    async resolveShareLink(input: FileMirrorShareLinkInputModel): Promise<FileMirrorShareLinkModel> {
        const link: FileMirrorShareLinkModel = await firstValueFrom(
            this.http.post<FileMirrorShareLinkModel>(this.resolveUrl('share-links'), input)
        );
        return { ...link, createdAt: new Date(link.createdAt) };
    }

    /**
     * Revokes the link of a path, which then opens nothing. A path without a link is left as it is.
     * @param connectionId - The id of the connection to the Nextcloud.
     * @param path - The path the link was asked for.
     */
    async revokeShareLink(connectionId: string, path: string): Promise<void> {
        await firstValueFrom(this.http.delete(this.resolveUrl('share-links'), { params: { connectionId, path } }));
    }

    // the dates arrive as the strings of json, which the models of zibri-contract declare as Date.
    private static toMirroredFile(file: MirroredFileModel): MirroredFileModel {
        return {
            ...file,
            mirroredAt: file.mirroredAt == undefined ? undefined : new Date(file.mirroredAt),
            conflictAt: file.conflictAt == undefined ? undefined : new Date(file.conflictAt)
        };
    }

    private resolveUrl(...segments: string[]): string {
        const base: string | undefined = this.config.fileMirrorBaseUrl;
        if (base == undefined) {
            throw new Error('The FileMirrorService needs the url of the file mirror routes of your api. '
                + 'Add provideWebDavConfig({ fileMirrorBaseUrl }) to the providers of your app.');
        }
        return [base, ...segments.map(segment => encodeURIComponent(segment))].join('/');
    }
}