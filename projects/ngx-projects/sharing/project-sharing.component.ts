import { Component, computed, input, InputSignal, InputSignalWithTransform, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { ProjectsAlertsComponent, ProjectSharingLabels, ProjectsViewDirective } from '@service-soft/ngx-projects/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingComponent } from '@service-soft/ui/heading';
import { InputOption } from '@service-soft/ui/input';
import { InputBooleanComponent } from '@service-soft/ui/input-boolean';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { LoadingDirective } from '@service-soft/ui/loading';
import { PROJECT_ROLES, ProjectRole, ProjectShareModel, ProjectShareResultModel, ProjectUserModel } from 'zibri-contract';

import { ProjectShareView } from './project-share-view.model';

/**
 * The people a project of the api of provideProjectsConfig is shared with, like its customer:
 * `<ngx-project-sharing [projectId]="id" [members]="members" />`. Each share shows the name of its user, their email
 * where the api gives it, and their role, which the user changes, or ends the share after asking. A form shares the
 * project by email: at once with a member of the tenant, and by an invitation into the tenant with anybody else, who
 * logs in with a password or with a link sent by email. With `members`, the members of the tenant your app knows, a
 * second form shares it with one of them. Sharing takes `projects.manage`, so show it to users who have it.
 */
@Component({
    selector: 'ngx-project-sharing',
    templateUrl: './project-sharing.component.html',
    imports: [
        ButtonComponent,
        FormComponent,
        HeadingComponent,
        InputBooleanComponent,
        InputSelectComponent,
        InputStringComponent,
        LoadingDirective,
        ProjectsAlertsComponent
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
    protected readonly roleOptions: InputOption<ProjectRole>[] = PROJECT_ROLES.map(role => ({
        label: this.commonLabels.roles[role],
        value: role
    }));

    /**
     * The email to share the project with.
     */
    protected readonly email: WritableSignal<string> = signal('');

    /**
     * The name of whom it is shared with by email.
     */
    protected readonly name: WritableSignal<string> = signal('');

    /**
     * The role to share it by email in.
     */
    protected readonly emailRole: WritableSignal<ProjectRole | undefined> = signal<ProjectRole | undefined>('viewer');

    /**
     * Whether a guest invited by email logs in with a link instead of a password.
     */
    protected readonly withoutPassword: WritableSignal<boolean> = signal(false);

    /**
     * The id of the member to share it with.
     */
    protected readonly memberId: WritableSignal<string | undefined> = signal(undefined);

    /**
     * The role to share it with the member in.
     */
    protected readonly memberRole: WritableSignal<ProjectRole | undefined> = signal<ProjectRole | undefined>('viewer');

    /**
     * Why the api refused the last change, its paragraphs one per line, or undefined.
     */
    protected readonly error: WritableSignal<string | undefined> = signal(undefined);

    /**
     * What the view last said about a change, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    private readonly revision: WritableSignal<number> = signal(0);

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
     * Changes the role of a share.
     * @param row - The share.
     * @param role - The new role, or undefined, which the select never gives.
     */
    protected async changeRole(row: ProjectShareView, role: ProjectRole | undefined): Promise<void> {
        if (role == undefined || role === row.role) {
            return;
        }
        await this.change(async () => {
            await this.projectsService.shareWithMember(this.projectId(), row.share.userId, role);
            return this.labels.roleChanged(row.name, this.commonLabels.roles[role]);
        });
    }

    /**
     * Ends a share, after asking.
     * @param row - The share.
     */
    protected async unshare(row: ProjectShareView): Promise<void> {
        if (!await this.confirm(this.labels.unshareQuestion(row.name), this.labels.unshareWarning, this.labels.unshareConfirm)) {
            return;
        }
        await this.change(async () => {
            await this.projectsService.unshare(this.projectId(), row.share.userId);
            return this.labels.unshared(row.name);
        });
    }

    /**
     * Shares the project by email, which the form only submits with an email, a name and a role.
     */
    protected async shareByEmail(): Promise<void> {
        const email: string = this.email().trim();
        const name: string = this.name().trim();
        await this.change(async () => {
            const result: ProjectShareResultModel = await this.projectsService.shareByEmail(this.projectId(), {
                email,
                name,
                role: this.emailRole() ?? 'viewer',
                withoutPassword: this.withoutPassword()
            });
            this.email.set('');
            this.name.set('');
            return result.share == undefined ? this.labels.invited(email) : this.labels.shared(result.share.user.name);
        });
    }

    /**
     * Shares the project with the member of the form.
     */
    protected async shareWithMember(): Promise<void> {
        const memberId: string | undefined = this.memberId();
        if (memberId == undefined) {
            return;
        }
        await this.change(async () => {
            const role: ProjectRole = this.memberRole() ?? 'viewer';
            const share: ProjectShareModel = await this.projectsService.shareWithMember(this.projectId(), memberId, role);
            this.memberId.set(undefined);
            return this.labels.shared(share.user.name);
        });
    }

    // a change of the shares: what the api refuses shows its message, what it does is announced, and the shares load
    // again
    private async change(send: () => Promise<string>): Promise<void> {
        this.error.set(undefined);
        this.announcement.set('');
        try {
            this.announcement.set(await send());
        }
        catch (error) {
            this.error.set(this.resolveErrorMessage(error));
        }
        this.revision.update(revision => revision + 1);
    }
}