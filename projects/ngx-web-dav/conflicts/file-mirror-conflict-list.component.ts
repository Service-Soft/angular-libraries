import { Component, inject, input, InputSignal, output, OutputEmitterRef } from '@angular/core';
import { FileMirrorConflictsLabels, WEB_DAV_CONFIG } from '@service-soft/ngx-web-dav/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';

import { FileMirrorConflictRow } from './file-mirror-conflict-row.model';

/**
 * The files in conflict of a page of the FileMirrorConflictsComponent, with the buttons that resolve each.
 */
@Component({
    selector: 'ngx-web-dav-conflict-list',
    templateUrl: './file-mirror-conflict-list.component.html',
    imports: [ButtonComponent, HeadingComponent],
    host: { class: 'contents' }
})
export class FileMirrorConflictListComponent {
    /**
     * The texts of the conflicts.
     */
    protected readonly labels: FileMirrorConflictsLabels = inject(WEB_DAV_CONFIG).labels.conflicts;

    /**
     * The files in conflict.
     */
    readonly rows: InputSignal<FileMirrorConflictRow[]> = input.required<FileMirrorConflictRow[]>();

    /**
     * Whether the user resolves conflicts.
     */
    readonly canManage: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether a conflict is being resolved, which disables the buttons.
     */
    readonly resolving: InputSignal<boolean> = input.required<boolean>();

    /**
     * The level of the headings of the files.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * Emits the file the user wants to overwrite with the last version mirrored.
     */
    readonly overwriteRequested: OutputEmitterRef<FileMirrorConflictRow> = output<FileMirrorConflictRow>();

    /**
     * Emits the file the user wants to stop mirroring.
     */
    readonly stopMirroringRequested: OutputEmitterRef<FileMirrorConflictRow> = output<FileMirrorConflictRow>();
}