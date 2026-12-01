import { ProjectRole, ProjectShareModel } from 'zibri-contract';

/**
 * A share of a project as the sharing shows it.
 */
export type ProjectShareView = {
    /**
     * The share.
     */
    share: ProjectShareModel,
    /**
     * The name of its user.
     */
    name: string,
    /**
     * The email of its user, for a user who sees every project, or undefined.
     */
    email: string | undefined,
    /**
     * Its role.
     */
    role: ProjectRole,
    /**
     * The name of the select of its role.
     */
    roleLabel: string,
    /**
     * The name of the button that ends it.
     */
    unshareLabel: string
};
