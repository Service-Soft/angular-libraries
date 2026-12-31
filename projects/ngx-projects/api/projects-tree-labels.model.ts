/**
 * The texts of the projects and their cards, to translate them.
 */
export type ProjectsTreeLabels = {
    /**
     * The heading of the projects.
     */
    projects: string,
    /**
     * The search of the projects by name.
     */
    search: string,
    /**
     * The tab of the projects that aren't archived.
     */
    activeProjects: string,
    /**
     * The tab of the archived projects.
     */
    archivedProjects: string,
    /**
     * What the projects say while there is no project.
     */
    noProjects: string,
    /**
     * What a tab says when no project matches the search.
     */
    noMatches: string,
    /**
     * What the archived tab says while no project is archived.
     */
    noArchivedProjects: string,
    /**
     * The heading of the projects below a project, on its page.
     */
    subProjects: string,
    /**
     * What the page of a project without any below it says.
     */
    noSubProjects: string,
    /**
     * How many tasks of a project and the ones below it are open.
     */
    openTasks: (count: number) => string,
    /**
     * How many of them are overdue.
     */
    overdueTasks: (count: number) => string,
    /**
     * The day the next of them is due on, formatted.
     */
    nextDue: (day: string) => string,
    /**
     * What a project says while none of them is due or overdue.
     */
    nothingDue: string,
    /**
     * How many people a project is shared with.
     */
    sharedWith: (count: number) => string,
    /**
     * The button that creates a project below the project of a section or the one shown.
     */
    createBelow: (name: string) => string,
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