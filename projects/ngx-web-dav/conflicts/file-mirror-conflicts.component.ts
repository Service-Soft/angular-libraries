import { HttpErrorResponse } from '@angular/common/http';
import { afterNextRender, booleanAttribute, Component, computed, effect, ElementRef, ErrorHandler, inject, Injector, input, InputSignalWithTransform, LOCALE_ID, resource, ResourceRef, runInInjectionContext, Signal, signal, untracked, WritableSignal } from '@angular/core';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { FileMirrorConflictsLabels, FileMirrorService, FileMirrorSourceLabelLoader, WEB_DAV_CONFIG, WebDavConfig } from '@service-soft/ngx-web-dav/api';
import { CalloutComponent } from '@service-soft/ui/callout';
import { ConfirmDialogComponent, ConfirmDialogData, DialogService } from '@service-soft/ui/dialog';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { LoadingDirective } from '@service-soft/ui/loading';
import { PaginationComponent } from '@service-soft/ui/pagination';
import { MirroredFileConflictResolution, MirroredFileModel, PaginationResult } from 'zibri-contract';

import { FileMirrorConflictListComponent } from './file-mirror-conflict-list.component';
import { FileMirrorConflictRow } from './file-mirror-conflict-row.model';

// the sections of a view are headed one level below it, and a heading of level 6 has no level below.
const SECTION_LEVELS: Record<HeadingLevel, HeadingLevel> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 6 };

const EMPTY_PAGE: PaginationResult<MirroredFileModel> = { items: [], totalAmount: 0 };

// tells the ids of several views on one page apart
let nextId: number = 0;

/**
 * The files the file mirror of the tenant didn't write, for a conflict, at the api of provideWebDavConfig, the latest
 * first and a page at a time: `<ngx-web-dav-conflicts canManage />`. Each shows where it was mirrored to, where it is
 * now when somebody moved it, the conflict in words, when it was found and what the file is of, as the
 * sourceLabelLoaders of the config load it. With `canManage`,
 * like `file-mirror.manage`, the user overwrites a file with the last version mirrored or stops mirroring it, each
 * after a question that says what happens. What the api refuses, like a server that can't be reached, shows its
 * message.
 */
@Component({
    selector: 'ngx-web-dav-conflicts',
    templateUrl: './file-mirror-conflicts.component.html',
    imports: [CalloutComponent, FileMirrorConflictListComponent, HeadingComponent, LoadingDirective, PaginationComponent],
    host: { class: 'block' }
})
export class FileMirrorConflictsComponent {
    /**
     * The config of the WebDAV connections and the file mirror.
     */
    protected readonly config: WebDavConfig = inject(WEB_DAV_CONFIG);

    /**
     * Whether the user resolves conflicts, like with `file-mirror.manage`. The default comes from provideWebDavConfig.
     */
    readonly canManage: InputSignalWithTransform<boolean, unknown> = input(
        this.config.canManageFileMirror,
        { transform: booleanAttribute }
    );

    /**
     * The texts of the conflicts.
     */
    protected readonly labels: FileMirrorConflictsLabels = this.config.labels.conflicts;

    /**
     * The level of the heading of the view.
     */
    protected readonly headingLevel: HeadingLevel = this.config.headingLevel;

    /**
     * The level of the headings of the files.
     */
    protected readonly sectionLevel: HeadingLevel = SECTION_LEVELS[this.config.headingLevel];

    /**
     * How many conflicts a page shows.
     */
    protected readonly pageSize: number = this.config.conflictsPageSize;

    /**
     * The page that shows.
     */
    protected readonly page: WritableSignal<number> = signal(1);

    /**
     * Whether a conflict is being resolved, which the api may take a moment for.
     */
    protected readonly resolving: WritableSignal<boolean> = signal(false);

    /**
     * Why the api refused resolving a conflict, one paragraph each, or none.
     */
    protected readonly error: WritableSignal<string[]> = signal([]);

    /**
     * What the view last said about a change, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    private readonly fileMirrorService: FileMirrorService = inject(FileMirrorService);

    private readonly dialogService: DialogService = inject(DialogService);

    private readonly injector: Injector = inject(Injector);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly element: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    private readonly locale: string = inject(LOCALE_ID);

    private readonly idPrefix: string = `ngx-web-dav-conflicts-${nextId++}`;

    // a resolved conflict leaves the page in place rather than loading it again, so the list and the focus in it stay
    private readonly conflicts: ResourceRef<PaginationResult<MirroredFileModel>> = resource({
        params: () => ({ page: this.page() }),
        loader: async ({ params }) => await this.fileMirrorService.resolveConflictPage(params.page, this.pageSize),
        defaultValue: EMPTY_PAGE
    });

    // what the files are of, by the type and id of their source, as the loaders of their source types loaded it. Kept for
    // the lifetime of the view, so a page loaded again, like after an overwrite, shows them at once and runs no loader
    // twice. A loader that fails goes to the ErrorHandler, and its file shows the type and the id of its source.
    private readonly sourceLabels: WritableSignal<Record<string, string>> = signal({});

    // the sources a loader ran for, including the ones still loading and the ones that failed
    private readonly requestedSources: Set<string> = new Set();

    // reading the value of a resource that failed throws.
    private readonly result: Signal<PaginationResult<MirroredFileModel>> = computed(() => {
        return this.conflicts.hasValue() ? this.conflicts.value() : EMPTY_PAGE;
    });

    /**
     * Whether the conflicts are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.conflicts.isLoading());

    /**
     * Whether the conflicts couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.conflicts.error() != undefined);

    /**
     * The conflicts of the page as they show.
     */
    protected readonly rows: Signal<FileMirrorConflictRow[]> = computed(() => this.result().items.map(file => this.toRow(file)));

    /**
     * How many files are in conflict on all pages together.
     */
    protected readonly totalAmount: Signal<number> = computed(() => this.result().totalAmount);

    /**
     * Whether the view says no file is in conflict: once the conflicts loaded.
     */
    protected readonly isEmpty: Signal<boolean> = computed(() => !this.isLoading() && !this.loadingFailed() && !this.rows().length);

    constructor() {
        effect(() => {
            const files: MirroredFileModel[] = this.result().items;
            // a loader may read signals, which must not make the effect run again
            untracked(() => {
                for (const file of files) {
                    void this.loadSourceLabel(file);
                }
            });
        });
    }

    /**
     * Overwrites a file with the last version mirrored, after asking.
     * @param row - The file.
     */
    protected async overwrite(row: FileMirrorConflictRow): Promise<void> {
        await this.resolve(row, MirroredFileConflictResolution.OVERWRITE, {
            title: this.labels.overwriteQuestion(row.file.path),
            paragraphs: [this.labels.overwriteWarning],
            confirmButtonLabel: this.labels.overwrite
        }, this.labels.overwritten(row.file.path));
    }

    /**
     * Stops mirroring a file, after asking.
     * @param row - The file.
     */
    protected async stopMirroring(row: FileMirrorConflictRow): Promise<void> {
        await this.resolve(row, MirroredFileConflictResolution.STOP_MIRRORING, {
            title: this.labels.stopMirroringQuestion(row.file.path),
            paragraphs: [this.labels.stopMirroringWarning],
            confirmButtonLabel: this.labels.stopMirroring
        }, this.labels.stoppedMirroring(row.file.path));
    }

    private async resolve(
        row: FileMirrorConflictRow,
        resolution: MirroredFileConflictResolution,
        question: Pick<ConfirmDialogData, 'title' | 'paragraphs' | 'confirmButtonLabel'>,
        announcement: string
    ): Promise<void> {
        if (this.resolving()) {
            return;
        }
        this.error.set([]);
        this.announcement.set('');
        const confirmed: boolean | undefined = await this.dialogService.open<boolean>(ConfirmDialogComponent, {
            ...question,
            cancelButtonLabel: this.labels.cancel,
            confirmButtonColor: 'error'
        }).closed;
        if (confirmed !== true) {
            return;
        }
        this.resolving.set(true);
        try {
            await this.fileMirrorService.resolveConflict(row.file.id, resolution);
        }
        catch (error) {
            this.error.set(this.resolveErrorParagraphs(error));
            return;
        }
        finally {
            this.resolving.set(false);
        }
        const remaining: number = this.result().items.length - 1;
        // a page left empty shows the one before it, loaded again
        if (remaining === 0 && this.page() > 1) {
            this.page.update(page => page - 1);
        }
        else {
            this.conflicts.update(page => ({
                items: page.items.filter(file => file.id !== row.file.id),
                totalAmount: page.totalAmount - 1
            }));
        }
        this.announcement.set(announcement);
        // the buttons that were focused are gone with their row: the first one left takes the focus
        afterNextRender({ write: () => this.element.querySelector<HTMLButtonElement>('ul button')?.focus() }, { injector: this.injector });
    }

    private toRow(file: MirroredFileModel): FileMirrorConflictRow {
        const conflictAt: Date | undefined = file.conflictAt ?? undefined;
        return {
            file,
            name: file.path.split('/').at(-1) ?? file.path,
            headingId: `${this.idPrefix}-${file.id}`,
            conflict: file.conflict == undefined ? '' : this.labels.conflictKinds[file.conflict],
            currentPath: file.currentPath === file.path ? undefined : file.currentPath,
            conflictAt: conflictAt == undefined ? '' : new Intl.DateTimeFormat(this.locale, this.config.dateTimeFormat).format(conflictAt),
            conflictAtIso: conflictAt?.toISOString() ?? '',
            source: this.sourceLabels()[this.getSourceKey(file)] ?? `${file.sourceType} ${file.sourceId}`
        };
    }

    // loads what a file is of with the loader of its source type, once per source: nothing without a loader, and one that
    // fails goes to the ErrorHandler
    private async loadSourceLabel(file: MirroredFileModel): Promise<void> {
        const loader: FileMirrorSourceLabelLoader | undefined = this.config.sourceLabelLoaders[file.sourceType];
        const key: string = this.getSourceKey(file);
        if (loader == undefined || this.requestedSources.has(key)) {
            return;
        }
        this.requestedSources.add(key);
        try {
            const label: string = await runInInjectionContext(this.injector, () => loader(file.sourceId));
            this.sourceLabels.update(labels => ({ ...labels, [key]: label }));
        }
        catch (error) {
            this.errorHandler.handleError(error);
        }
    }

    private getSourceKey(file: MirroredFileModel): string {
        return `${file.sourceType} ${file.sourceId}`;
    }

    // the paragraphs of the message of the api, all of them
    private resolveErrorParagraphs(error: unknown): string[] {
        if (!(error instanceof HttpErrorResponse)) {
            throw error;
        }
        return ErrorResponseUtilities.findMessage(error)?.split('\n') ?? [this.labels.requestFailed];
    }
}