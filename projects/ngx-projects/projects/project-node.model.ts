import { ProjectModel } from 'zibri-contract';

/**
 * A project of the tree, with the projects below it.
 */
export type ProjectNode = {
    /**
     * The project.
     */
    project: ProjectModel,
    /**
     * The link to its board.
     */
    link: string[],
    /**
     * Whether it is archived.
     */
    archived: boolean,
    /**
     * The projects directly below it, by name.
     */
    children: ProjectNode[]
};
