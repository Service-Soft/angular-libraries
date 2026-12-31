import { BasePropertyDefinition } from './base-property-definition.model';
import { CallbackReference } from './callback-reference.model';
import { EnumLabels } from './enum-labels.type';
import { SerializedRegExp } from './serialized-reg-exp.model';
import { StringDisplayStyle } from './string-display-style.type';
import { StringFormat } from './string-format.type';
import { StringOption } from './string-option.model';

/**
 * What a string property says about itself, with every value set.
 */
export type StringPropertyDefinition = BasePropertyDefinition<string> & {
    /**
     * The kind of the property.
     */
    type: 'string',
    /**
     * How the field shows.
     */
    displayStyle: StringDisplayStyle,
    /**
     * The format of the value, if it has one.
     */
    format: StringFormat | undefined,
    /**
     * The least number of characters.
     */
    minLength: number | undefined,
    /**
     * The most number of characters.
     */
    maxLength: number | undefined,
    /**
     * A pattern the whole value has to match, as a string or with its flags.
     */
    regex: string | SerializedRegExp | undefined,
    /**
     * The reference to a rule of your own the value has to meet, like the check digits of an IBAN.
     */
    validate: CallbackReference | undefined,
    /**
     * The enum the value is one of, which makes the field a select of its values, or its choices with the display style
     * 'segmented' or 'cards'.
     */
    enum: Record<string, string> | undefined,
    /**
     * The labels of the members of the enum, by their values. A member without one shows its value.
     */
    enumLabels: EnumLabels,
    /**
     * The texts the field suggests while the user types, with the display style 'autocomplete', or the ones a select
     * offers, with the display style 'dropdown': a list, or the reference to the callback of the entity that resolves it.
     */
    options: (string | StringOption)[] | CallbackReference | undefined,
    /**
     * The reference to the callback that loads the texts the field offers, in place of options.
     */
    loadOptions: CallbackReference | undefined,
    /**
     * The reference to the callback that searches the texts the field offers, like on the server, with what the user
     * types. Optional, so a definition made before it, like by an api that doesn't know it, still is one.
     */
    searchOptions?: CallbackReference | undefined,
    /**
     * The names of the properties whose change loads the options again.
     */
    loadOptionsDependsOn: string[] | undefined,
    /**
     * Whether only the options can be the value, nothing else the user types.
     */
    restrictToOptions: boolean,
    /**
     * What an empty select says, like what an empty value means: a text, or the reference to the callback that
     * resolves it.
     */
    placeholder: string | CallbackReference | undefined,
    /**
     * Whether the value is a password: the field hides it, the form of an existing entity starts empty and keeps the
     * stored one while it stays empty, and the entity read from the server never has it.
     */
    password: boolean,
    /**
     * Whether a password is typed a second time, which has to match. Only sent once.
     */
    confirmation: boolean,
    /**
     * The label of the field that repeats a password, else the one of the config of the password field.
     */
    confirmationDisplayName: string | undefined,
    /**
     * Whether the field of a password shows how hard it is to guess.
     */
    passwordStrength: boolean,
    /**
     * What a field of one line holds, for the browser to fill it in, like 'name', 'email' or 'tel'.
     */
    autocomplete: string | undefined,
    /**
     * How many lines the field of several lines shows at least, like 6 for a description that is usually long. The
     * textareaRows of provideInputConfig of ui when left out.
     */
    rows?: number
};