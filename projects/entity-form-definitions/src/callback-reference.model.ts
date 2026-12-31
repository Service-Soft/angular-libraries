/**
 * What a definition holds in place of a callback, like the function that decides whether a field is required: the name
 * the callback is registered under where the definition is used, like 'User.email.required'.
 */
export type CallbackReference = {
    /**
     * The name of the callback, by default `<entity>.<property>.<field>`, see CallbackReferenceUtilities.
     */
    callback: string
};