import { Component, computed, inject, Injector, input, InputSignal, InputSignalWithTransform, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { EntityDialogService } from '@service-soft/ngx-entity/dialog';
import { ProjectsAlertsComponent, ProjectSharingLabels, ProjectsViewDirective } from '@service-soft/ngx-projects/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { HeadingComponent } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { ListComponent, ListItemComponent } from '@service-soft/ui/list';
import { LoadingDirective } from '@service-soft/ui/loading';
import { ProjectRole, ProjectShareModel, ProjectUserModel } from 'zibri-contract';

import { ProjectShareByEmail } from './project-share-by-email.entity';
import { ProjectShareByEmailService } from './project-share-by-email.service';
import { getRoleOptions } from './project-share-role-options.function';
import { ProjectShareView } from './project-share-view.model';
import { ProjectShareWithMember } from './project-share-with-member.entity';
import { ProjectShareWithMemberService } from './project-share-with-member.service';
import { ProjectSharingMembersService } from './project-sharing-members.service';

/**
 * The people a project of the api of provideProjectsConfig is shared with, like its customer:
 * `<ngx-project-sharing [projectId]="id" [members]="members" />`. Each share shows the name of its user, their email
 * where the api gives it, and their role, which the user changes, or ends the share after asking. A button next to the
 * heading shares the project by email, in a dialog: at once with a member of the tenant, and by an invitation into the
 * tenant with anybody else, who logs in with a password or with a link sent by email. With `members`, the members of
 * the tenant your app knows, a second button shares it with one of them it isn't shared with yet. The dialogs are
 * ngx-entity forms, which show what the api refuses at its field. Sharing takes `projects.manage`, so show it to users
 * who have it.
 */
@Component({
    selector: 'ngx-project-sharing',
    templateUrl: './project-sharing.component.html',
    imports: [
        ButtonComponent,
        HeadingComponent,
        InputSelectComponent,
        ListComponent,
        ListItemComponent,
        LoadingDirective,
        ProjectsAlertsComponent
    ],
    // the services of the entities here rather than in the root, so they read with the ProjectsService of where it is
    // used. The dialogs get them through the injector they are opened with
    providers: [
        ProjectSharingMembersService,
        ProjectShareByEmailService,
        ProjectShareWithMemberService
    ],
    host: { class: 'block' }
})
export class ProjectSharingComponent extends ProjectsViewDirective {
    /**
     * The id of the project, like from the route with withComponentInputBinding.
     */
    readonly projectId: InputSignal<string> = input.required<string>();

    /**
     * The members of the tenant to share the project with by name, like the guests of your app. The api has no list of
     * them; without any, the project is shared by email only.
     */
    // none as well when a route binds the input and has no value for it, which sets it to undefined
    readonly members: InputSignalWithTransform<ProjectUserModel[], ProjectUserModel[] | undefined> = input<
        ProjectUserModel[],
        ProjectUserModel[] | undefined
    >(
        [],
        { transform: (members: ProjectUserModel[] | undefined) => members ?? [] }
    );

    /**
     * The texts of the sharing.
     */
    protected readonly labels: ProjectSharingLabels = this.config.labels.sharing;

    /**
     * The roles a project is shared in.
     */
    protected readonly roleOptions: InputOption<ProjectRole>[] = getRoleOptions();

    /**
     * What the view last said about a change, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    private readonly revision: WritableSignal<number> = signal(0);

    private readonly entityDialogService: EntityDialogService = inject(EntityDialogService);

    // the forms of the dialogs inject from it, so they find what is provided here and on the route.
    private readonly injector: Injector = inject(Injector);

    private readonly shareByEmailService: ProjectShareByEmailService = inject(ProjectShareByEmailService);

    private readonly shareWithMemberService: ProjectShareWithMemberService = inject(ProjectShareWithMemberService);

    private readonly membersService: ProjectSharingMembersService = inject(ProjectSharingMembersService);

    private readonly shares: ResourceRef<ProjectShareModel[] | undefined> = resource({
        params: () => ({ projectId: this.projectId(), revision: this.revision() }),
        loader: async ({ params }) => await this.projectsService.resolveShares(params.projectId)
    });

    /**
     * Whether the shares are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.shares.isLoading());

    /**
     * Whether the shares couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.shares.error() != undefined);

    /**
     * The shares, by name.
     */
    protected readonly rows: Signal<ProjectShareView[]> = computed(() => {
        const shares: ProjectShareModel[] = this.shares.hasValue() ? this.shares.value() ?? [] : [];
        return shares
            .map(share => ({
                share,
                name: share.user.name,
                email: share.user.email,
                role: share.role,
                roleLabel: this.labels.roleOf(share.user.name),
                unshareLabel: this.labels.unshare(share.user.name)
            }))
            .sort((a, b) => a.name.localeCompare(b.name));
    });

    /**
     * The members the project isn't shared with yet.
     */
    protected readonly memberOptions: Signal<InputOption<string>[]> = computed(() => {
        const shared: Set<string> = new Set(this.rows().map(row => row.share.userId));
        return this.members()
            .filter(member => !shared.has(member.id))
            .map(member => ({ label: member.email == undefined ? member.name : `${member.name} (${member.email})`, value: member.id }));
    });

    /**
     * Changes the role of a share from the question that confirms it, as it may take away what they may do, their own
     * too.
     * @param row - The share.
     * @param role - The new role, or undefined, which the select never gives.
     * @param select - The select of the role, which shows the role of the share again when the user doesn't confirm.
     */
    protected async changeRole(
        row: ProjectShareView,
        role: ProjectRole | undefined,
        select: InputSelectComponent<ProjectRole>
    ): Promise<void> {
        if (role == undefined || role === row.role) {
            return;
        }
        this.announcement.set('');
        const changed: boolean = await this.confirm(
            this.labels.changeRoleQuestion(row.name, this.commonLabels.roles[role]),
            this.labels.changeRoleWarning,
            this.labels.changeRoleConfirm,
            async () => await this.projectsService.shareWithMember(this.projectId(), row.share.userId, role)
        );
        if (!changed) {
            select.value.set(row.role);
            return;
        }
        this.announcement.set(this.labels.roleChanged(row.name, this.commonLabels.roles[role]));
        this.revision.update(revision => revision + 1);
    }

    /**
     * Ends a share from the question that confirms it.
     * @param row - The share.
     */
    protected async unshare(row: ProjectShareView): Promise<void> {
        this.announcement.set('');
        const unshared: boolean = await this.confirm(
            this.labels.unshareQuestion(row.name),
            this.labels.unshareWarning,
            this.labels.unshareConfirm,
            async () => await this.projectsService.unshare(this.projectId(), row.share.userId)
        );
        if (unshared) {
            this.announcement.set(this.labels.unshared(row.name));
            this.revision.update(revision => revision + 1);
        }
    }

    /**
     * Opens the dialog that shares the project by email, and says once it is shared or an invitation was sent.
     */
    protected async shareByEmail(): Promise<void> {
        this.announcement.set('');
        const share: ProjectShareByEmail | undefined = await this.entityDialogService.create(this.shareByEmailService, {
            title: this.labels.shareByEmail,
            saveLabel: this.labels.shareByEmail,
            scope: { projectId: this.projectId() },
            injector: this.injector
        });
        if (share != undefined) {
            this.shared(share.sharedWith == undefined ? this.labels.invited(share.email) : this.labels.shared(share.sharedWith));
        }
    }

    /**
     * Opens the dialog that shares the project with one of the members it isn't shared with yet, and says once it is.
     */
    protected async shareWithMember(): Promise<void> {
        this.announcement.set('');
        this.membersService.options.set(this.memberOptions());
        const share: ProjectShareWithMember | undefined = await this.entityDialogService.create(this.shareWithMemberService, {
            title: this.labels.shareWithMember,
            saveLabel: this.labels.shareWithMember,
            scope: { projectId: this.projectId() },
            size: 'md',
            injector: this.injector
        });
        if (share?.sharedWith != undefined) {
            this.shared(this.labels.shared(share.sharedWith));
        }
    }

    // a new share: it is announced, and the shares load again
    private shared(announcement: string): void {
        this.announcement.set(announcement);
        this.revision.update(revision => revision + 1);
    }
}