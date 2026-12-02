/**
 * The paths below a request, `<baseUrl>/<id>/<path>`, that decide it.
 */
export type ApprovalRequestsPaths = {
    /**
     * Approves a request, with a POST of its note. 'approve' by default.
     */
    approve: string,
    /**
     * Rejects a request, with a POST of its note. 'reject' by default.
     */
    reject: string
};