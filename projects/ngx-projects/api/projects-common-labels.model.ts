import { ProjectRole } from 'zibri-contract';

/**
 * The texts several views of the projects show, to translate them.
 */
export type ProjectsCommonLabels = {
    /**
     * What screen readers read while a view loads.
     */
    loading: string,
    /**
     * What a view says when what it shows couldn't be loaded.
     */
    loadingFailed: string,
    /**
     * What a view says when a request was refused without a message of the server, like without a connection.
     */
    requestFailed: string,
    /**
     * A user whose name the api didn't give.
     */
    unknownUser: string,
    /**
     * The badge of an archived project.
     */
    archived: string,
    /**
     * What each role is called.
     */
    roles: Record<ProjectRole, string>,
    /**
     * The button that saves a form.
     */
    save: string,
    /**
     * The button that ends a form or a question without doing anything.
     */
    cancel: string,
    /**
     * The button that changes something.
     */
    edit: string,
    /**
     * The button that deletes something.
     */
    delete: string,
    /**
     * The name of a menu of actions, from what it is of.
     */
    actionsOf: (name: string) => string
};
