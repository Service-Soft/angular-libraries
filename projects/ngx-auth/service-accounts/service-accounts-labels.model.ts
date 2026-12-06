/**
 * The texts of the service accounts.
 */
export type ServiceAccountsLabels = {
    /**
     * The heading.
     */
    title: string,
    /**
     * Says what a service account is, below the heading.
     */
    description: string,
    /**
     * Read by screen readers while the service accounts load.
     */
    loading: string,
    /**
     * Shown when the service accounts couldn't be loaded.
     */
    loadingFailed: string,
    /**
     * Shown when a request failed without a message of the api, like without a connection.
     */
    failed: string,
    /**
     * Shown while there is no service account.
     */
    noServiceAccounts: string,
    /**
     * The button that opens the form creating a service account, and the heading of that form.
     */
    create: string,
    /**
     * The name of a service account.
     */
    name: string,
    /**
     * What the name is made of.
     */
    nameHint: string,
    /**
     * The platform roles of a service account.
     */
    roles: string,
    /**
     * What the platform roles are.
     */
    rolesHint: string,
    /**
     * The roles of a service account in the tenant the user acts in.
     */
    tenantRoles: string,
    /**
     * What the roles in the tenant are.
     */
    tenantRolesHint: string,
    /**
     * Shown for a service account without roles, and a key without permissions.
     */
    none: string,
    /**
     * The button that saves a form.
     */
    save: string,
    /**
     * The button that closes a form or a question without changing anything.
     */
    cancel: string,
    /**
     * Announced once a service account was created, from its name.
     */
    created: (name: string) => string,
    /**
     * The button that opens the form changing the roles of a service account.
     */
    changeRoles: string,
    /**
     * Announced once the roles of a service account were saved, from its name.
     */
    rolesSaved: (name: string) => string,
    /**
     * The button that deletes a service account.
     */
    delete: string,
    /**
     * The question before a service account is deleted, from its name.
     */
    deleteQuestion: (name: string) => string,
    /**
     * Says what deleting a service account does.
     */
    deleteWarning: string,
    /**
     * Announced once a service account was deleted, from its name.
     */
    deleted: (name: string) => string,
    /**
     * The heading of the API keys of a service account.
     */
    apiKeys: string,
    /**
     * Shown for a service account without API keys.
     */
    noApiKeys: string,
    /**
     * The button that opens the form adding an API key, and the heading of that form.
     */
    addApiKey: string,
    /**
     * The name of an API key.
     */
    apiKeyName: string,
    /**
     * What the name of an API key is for.
     */
    apiKeyNameHint: string,
    /**
     * The permissions of an API key.
     */
    permissions: string,
    /**
     * What the permissions of a key are.
     */
    permissionsHint: string,
    /**
     * When an API key stops working.
     */
    expiresAt: string,
    /**
     * What the expiry of a new key means.
     */
    expiresAtHint: string,
    /**
     * Shown for a key that works until it is revoked.
     */
    neverExpires: string,
    /**
     * Whether a new key acts only in the tenant the user acts in.
     */
    bindToTenant: string,
    /**
     * What binding a new key to the tenant means.
     */
    bindToTenantHint: string,
    /**
     * Whether a new key is only exchanged for tokens bound to a DPoP key.
     */
    requireDpop: string,
    /**
     * What requiring DPoP means.
     */
    requireDpopHint: string,
    /**
     * Where an API key acts.
     */
    actsIn: string,
    /**
     * Shown for a key bound to the tenant the user acts in.
     */
    thisTenant: string,
    /**
     * Shown for a key bound to another tenant.
     */
    otherTenant: string,
    /**
     * Shown for a key that acts in every tenant of its service account.
     */
    everyTenant: string,
    /**
     * When an API key was last used.
     */
    lastUsedAt: string,
    /**
     * Shown for a key never used.
     */
    neverUsed: string,
    /**
     * When an API key was created.
     */
    createdAt: string,
    /**
     * Announced once an API key was created, from its name.
     */
    apiKeyCreated: (name: string) => string,
    /**
     * The heading of the key that was just created, from the name of the key.
     */
    secretTitle: (name: string) => string,
    /**
     * Says that the key is shown once.
     */
    secretWarning: string,
    /**
     * The button that copies the key.
     */
    copy: string,
    /**
     * Announced once the key was copied.
     */
    copied: string,
    /**
     * Shown when the browser didn't copy the key.
     */
    copyFailed: string,
    /**
     * The button that hides the key once it was copied.
     */
    done: string,
    /**
     * The button that revokes an API key.
     */
    revoke: string,
    /**
     * The question before an API key is revoked, from its name.
     */
    revokeQuestion: (name: string) => string,
    /**
     * Says what revoking a key does.
     */
    revokeWarning: string,
    /**
     * Announced once an API key was revoked, from its name.
     */
    revoked: (name: string) => string,
    /**
     * The heading of the MCP tools a service account can use.
     */
    mcpTools: string,
    /**
     * Says which tools are listed.
     */
    mcpToolsDescription: string,
    /**
     * Shown for a service account that can use no tool.
     */
    noMcpTools: string,
    /**
     * Shown when the tools couldn't be loaded.
     */
    mcpToolsLoadingFailed: string,
    /**
     * Shown for a tool that reads.
     */
    readTool: string,
    /**
     * Shown for a tool that proposes a change, which a person approves, or a policy of its action at once.
     */
    writeTool: string
};