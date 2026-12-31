import { inject } from '@angular/core';
import { Property } from '@service-soft/ngx-entity/entity';
import { PROJECTS_CONFIG, ProjectSharingLabels } from '@service-soft/ngx-projects/api';
import { ProjectRole } from 'zibri-contract';

import { getRoleOptions } from './project-share-role-options.function';
import { ProjectSharingMembersService } from './project-sharing-members.service';

/**
 * A share of a project with a member of the tenant your app names, as the ProjectShareWithMemberService sends it, like
 * in the dialog of the sharing, which offers the members the project isn't shared with yet. Its texts are the ones of
 * provideProjectsConfig.
 */
export class ProjectShareWithMember {
    /**
     * The id of the member.
     */
    @Property.string({
        displayName: () => getLabels().member,
        displayStyle: 'dropdown',
        // the members of the sharing the dialog was opened from
        loadOptions: async () => await Promise.resolve(inject(ProjectSharingMembersService).options()),
        restrictToOptions: true,
        defaultWidths: [12, 12, 12]
    })
    memberId!: string;

    /**
     * The role it is shared in.
     */
    @Property.string({
        displayName: () => getLabels().role,
        displayStyle: 'dropdown',
        loadOptions: async () => await Promise.resolve(getRoleOptions()),
        restrictToOptions: true,
        default: 'viewer',
        defaultWidths: [12, 12, 12]
    })
    role!: ProjectRole;

    // what the api answers.
    /**
     * The name of the member it was shared with.
     */
    @Property.string({ displayName: 'Shared with', required: false, omitForCreate: true, readonly: true, display: false })
    sharedWith?: string;
}

/**
 * Gets the texts of the sharing, as a text of the form runs in its injection context.
 * @returns The texts of the sharing.
 */
function getLabels(): ProjectSharingLabels {
    return inject(PROJECTS_CONFIG).labels.sharing;
}