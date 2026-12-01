/**
 * The texts of the share link of a file or a folder, to translate them.
 */
export type FileMirrorShareLinkLabels = {
    /**
     * The button that shares the file or the folder by a link, or shows the link it is shared by already.
     */
    share: string,
    /**
     * What shows while the api creates the link.
     */
    sharing: string,
    /**
     * The name of the link.
     */
    link: string,
    /**
     * When the link expires, from the day.
     */
    expiresOn: (day: string) => string,
    /**
     * The button that copies the link.
     */
    copy: string,
    /**
     * What screen readers hear once the link was copied.
     */
    copied: string,
    /**
     * What the view says when the browser refused to copy the link.
     */
    copyFailed: string,
    /**
     * The button that revokes the link.
     */
    revoke: string,
    /**
     * The button that closes the question without doing anything.
     */
    cancel: string,
    /**
     * The question before the link is revoked.
     */
    revokeQuestion: string,
    /**
     * What revoking the link does.
     */
    revokeWarning: string,
    /**
     * What screen readers hear once the link shows.
     */
    shared: string,
    /**
     * What screen readers hear once the link was revoked.
     */
    revoked: string,
    /**
     * What the view says when a request was refused without a message of the server, like without a connection.
     */
    requestFailed: string
};
