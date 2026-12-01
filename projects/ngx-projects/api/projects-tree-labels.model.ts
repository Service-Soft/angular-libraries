/**
 * The texts of the tree of the projects, to translate them.
 */
export type ProjectsTreeLabels = {
    /**
     * The name of the tree.
     */
    projects: string,
    /**
     * The search of the projects by name.
     */
    search: string,
    /**
     * The checkbox that lists the archived projects as well.
     */
    includeArchived: string,
    /**
     * What the tree says while there is no project.
     */
    noProjects: string,
    /**
     * What the tree says when no project matches the search.
     */
    noMatches: string,
    /**
     * The heading and the button of the form that creates a project.
     */
    create: string,
    /**
     * The name of a project.
     */
    name: string,
    /**
     * The project a new one is created below.
     */
    parent: string,
    /**
     * The option of the parent for a project at the top.
     */
    noParent: string,
    /**
     * The item of the menu of a project that creates one below it.
     */
    addBelow: string,
    /**
     * The item of the menu of a project that archives it.
     */
    archive: string,
    /**
     * The item of the menu of an archived project that brings it back.
     */
    unarchive: string,
    /**
     * What screen readers hear once a project was created.
     */
    created: (name: string) => string,
    /**
     * What screen readers hear once a project was archived.
     */
    archivedProject: (name: string) => string,
    /**
     * What screen readers hear once a project was brought back.
     */
    unarchivedProject: (name: string) => string
};
