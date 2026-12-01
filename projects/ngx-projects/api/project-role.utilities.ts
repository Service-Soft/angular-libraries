import { PROJECT_ROLES, ProjectModel, ProjectRole } from 'zibri-contract';

/**
 * What a role on a project allows, which the views show their controls by. The api decides on every request; the views
 * only leave out what the role can't do.
 */
export abstract class ProjectRoleUtilities {
    /**
     * Whether a role writes comments: a commenter and an editor, of a project that isn't archived.
     * @param role - The role, like the one the api answers in the access of a board, or undefined while it loads.
     * @param project - The project, or undefined while it loads, which allows nothing.
     * @returns Whether it does.
     */
    static mayComment(role: ProjectRole | undefined, project: ProjectModel | undefined): boolean {
        return project != undefined && project.archivedAt == undefined && this.isAtLeast(role, 'commenter');
    }

    /**
     * Whether a role writes the tasks, columns and labels of a project: an editor of one that isn't archived.
     * @param role - The role, like the one the api answers in the access of a board, or undefined while it loads.
     * @param project - The project, or undefined while it loads, which allows nothing.
     * @returns Whether it does.
     */
    static mayEdit(role: ProjectRole | undefined, project: ProjectModel | undefined): boolean {
        return project != undefined && project.archivedAt == undefined && this.isAtLeast(role, 'editor');
    }

    // the roles are ordered from the least to the most, and no role allows nothing
    private static isAtLeast(role: ProjectRole | undefined, least: ProjectRole): boolean {
        return role != undefined && PROJECT_ROLES.indexOf(role) >= PROJECT_ROLES.indexOf(least);
    }
}
