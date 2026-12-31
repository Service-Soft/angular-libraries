/**
 * The texts of the sharing of a project, to translate them.
 */
export type ProjectSharingLabels = {
    /**
     * The heading of the shares.
     */
    shares: string,
    /**
     * What the view says while the project is shared with nobody.
     */
    noShares: string,
    /**
     * Says that the shares of the projects above apply as well.
     */
    inheritedHint: string,
    /**
     * The role of a share.
     */
    role: string,
    /**
     * The role of a share, from the name of its user, for screen readers.
     */
    roleOf: (name: string) => string,
    /**
     * The button that ends a share, from the name of its user.
     */
    unshare: (name: string) => string,
    /**
     * The question before ending a share, from the name of its user.
     */
    unshareQuestion: (name: string) => string,
    /**
     * What ending a share does, asked before.
     */
    unshareWarning: string,
    /**
     * The button of the question that ends a share.
     */
    unshareConfirm: string,
    /**
     * The question before changing the role of a share, from the name of its user and the new role.
     */
    changeRoleQuestion: (name: string, role: string) => string,
    /**
     * What changing the role of a share does, asked before.
     */
    changeRoleWarning: string,
    /**
     * The button of the question that changes the role of a share.
     */
    changeRoleConfirm: string,
    /**
     * The heading and the button of the form that shares by email.
     */
    shareByEmail: string,
    /**
     * The email address to share with.
     */
    email: string,
    /**
     * The name of whom the project is shared with.
     */
    name: string,
    /**
     * The hint of the name.
     */
    nameHint: string,
    /**
     * The checkbox of a guest who logs in with a link sent by email.
     */
    withoutPassword: string,
    /**
     * The heading and the button of the form that shares with a member.
     */
    shareWithMember: string,
    /**
     * The member to share with.
     */
    member: string,
    /**
     * What screen readers hear once the project was shared, from the name.
     */
    shared: (name: string) => string,
    /**
     * What the view says once an invitation was sent, from the email address.
     */
    invited: (email: string) => string,
    /**
     * What screen readers hear once a role changed, from the name and the role.
     */
    roleChanged: (name: string, role: string) => string,
    /**
     * What screen readers hear once a share ended, from the name.
     */
    unshared: (name: string) => string
};