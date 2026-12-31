import { inject } from '@angular/core';
import { Property } from '@service-soft/ngx-entity/entity';
import { PROJECTS_CONFIG, ProjectSharingLabels } from '@service-soft/ngx-projects/api';
import { ProjectRole } from 'zibri-contract';

import { getRoleOptions } from './project-share-role-options.function';

/**
 * A share of a project by email, as the ProjectShareByEmailService sends it, like in the dialog of the sharing: with a
 * member of the tenant at once, and by an invitation into the tenant with anybody else, who logs in with a password or
 * with a link sent by email. Its texts are the ones of provideProjectsConfig.
 */
export class ProjectShareByEmail {
    /**
     * The email address to share with.
     */
    @Property.string({ displayName: () => getLabels().email, format: 'email', autocomplete: 'off' })
    email!: string;

    /**
     * The name of whom it is shared with, for an invitation.
     */
    @Property.string({ displayName: () => getLabels().name, description: () => getLabels().nameHint, autocomplete: 'off' })
    name!: string;

    /**
     * The role it is shared in.
     */
    @Property.string({
        displayName: () => getLabels().role,
        displayStyle: 'dropdown',
        loadOptions: async () => await Promise.resolve(getRoleOptions()),
        restrictToOptions: true,
        default: 'viewer'
    })
    role!: ProjectRole;

    /**
     * Whether a guest who is invited logs in with a link sent by email instead of a password.
     */
    @Property.boolean({ displayName: () => getLabels().withoutPassword, default: false, defaultWidths: [12, 12, 12] })
    withoutPassword!: boolean;

    // what the api answers.
    /**
     * The name of the member of the tenant the project was shared with at once, or undefined when an invitation was sent.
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