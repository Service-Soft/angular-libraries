import { ProjectModel, ProjectWithSummaryModel } from 'zibri-contract';

import { ProjectNode } from './project-node.model';

/**
 * Builds the tree of the projects a user sees from the list the api answers.
 */
export abstract class ProjectTreeUtilities {
    /**
     * Builds the tree of projects. A project whose parent the user doesn't see, like the one shared with a guest, is at
     * the top.
     * @param projects - The projects, at any depth.
     * @param search - Keeps only the projects whose name contains it, in any case, and the projects above them. Empty
     * for every project.
     * @param getLink - Gets the link to the board of a project from its id.
     * @returns The projects at the top, each with the ones below it, by name.
     */
    static buildTree(projects: ProjectWithSummaryModel[], search: string, getLink: (projectId: string) => string[]): ProjectNode[] {
        const ids: Set<string> = new Set(projects.map(project => project.id));
        const query: string = search.trim().toLocaleLowerCase();
        const build: (parentId: string | undefined) => ProjectNode[] = parentId => projects
            .filter(project => parentId == undefined
                ? project.parentId == undefined || !ids.has(project.parentId)
                : project.parentId === parentId)
            .sort((a, b) => a.name.localeCompare(b.name))
            .map(project => ({
                project,
                link: getLink(project.id),
                archived: project.archivedAt != undefined,
                children: build(project.id)
            }))
            .filter(node => query === '' || node.project.name.toLocaleLowerCase().includes(query) || node.children.length > 0);
        return build(undefined);
    }

    /**
     * Finds a project of a tree, at any depth.
     * @param tree - The projects at the top, each with the ones below it.
     * @param projectId - The id of the project.
     * @returns The project with the ones below it, or undefined where the tree doesn't have it.
     */
    static findNode(tree: ProjectNode[], projectId: string): ProjectNode | undefined {
        for (const node of tree) {
            const found: ProjectNode | undefined = node.project.id === projectId ? node : this.findNode(node.children, projectId);
            if (found != undefined) {
                return found;
            }
        }
        return undefined;
    }

    /**
     * Gets the names of a project and the ones above it, like 'Internal › Marketing › SEO blog', to tell projects of
     * the same name apart.
     * @param project - The project.
     * @param projects - Every project the user sees.
     * @returns The names from the top down.
     */
    static getPath(project: ProjectModel, projects: ProjectModel[]): string {
        const names: string[] = [project.name];
        const seen: Set<string> = new Set([project.id]);
        let parent: ProjectModel | undefined = projects.find(candidate => candidate.id === project.parentId);
        while (parent != undefined && !seen.has(parent.id)) {
            names.unshift(parent.name);
            seen.add(parent.id);
            const parentId: string | null | undefined = parent.parentId;
            parent = projects.find(candidate => candidate.id === parentId);
        }
        return names.join(' › ');
    }
}