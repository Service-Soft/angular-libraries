import { Injectable, signal, WritableSignal } from '@angular/core';
import { InputOption } from '@service-soft/ui/input';

/**
 * The members of the tenant the sharing offers in its dialog that shares with a member: those the project isn't shared
 * with yet. Provided by the sharing, whose dialogs inject from it. Only used by the sharing.
 */
@Injectable()
export class ProjectSharingMembersService {
    /**
     * The members to choose from, by their id.
     */
    readonly options: WritableSignal<InputOption<string>[]> = signal([]);
}