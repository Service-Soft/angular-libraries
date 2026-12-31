import { EnumLabels, StringDisplayStyle, StringFormat, StringOption } from '@service-soft/entity-form-definitions';

import { BasePropertyShape, PropertyDescription } from './base-property-shape.model';
import { DefinitionMode } from './definition-mode.model';
import { CallbackSlot, RegExpSlot, KeysSlot } from './definition-slot.type';
import { EntityOptionsLoader, EntityOptionsSearch } from './entity-options-loader.type';

/**
 * The texts the field of a string offers: a list, or a function of the entity that resolves it.
 */
export type StringOptions<T, M extends DefinitionMode> = (string | StringOption)[]
    | CallbackSlot<M, (entity: Partial<T>, parent?: object) => (string | StringOption)[]>;

/**
 * What a string property says about itself, with every value set.
 */
export type StringPropertyShape<T, M extends DefinitionMode> = BasePropertyShape<T, string, M> & {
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
     * A pattern the whole value has to match.
     */
    regex: RegExpSlot<M> | undefined,
    /**
     * A rule of your own the value has to meet, like the check digits of an IBAN: it gets the text, never an empty one,
     * which is left to required, and the values of the form, and returns the error, or undefined for a valid text.
     */
    validate: CallbackSlot<M, (text: string, entity: Partial<T>, parent?: object) => string | undefined> | undefined,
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
     * offers, with the display style 'dropdown'.
     */
    options: StringOptions<T, M> | undefined,
    /**
     * Loads the texts the field offers, like from the server, in place of options: when the field shows, and again
     * when one of loadOptionsDependsOn changes.
     */
    loadOptions: CallbackSlot<M, EntityOptionsLoader<T, string | StringOption>> | undefined,
    /**
     * Searches the texts the field offers, like on the server, in place of options and loadOptions: with what the user
     * types, a moment after they stopped, and empty when the field shows and again when one of loadOptionsDependsOn
     * changes, which clears the value. Only a text it found can be the value, as with restrictToOptions. For many
     * options, like the invoices of years; loadOptions searches the ones it loaded in the browser. Optional, so a
     * definition made before it, like by an api that doesn't know it, still is one.
     */
    searchOptions?: CallbackSlot<M, EntityOptionsSearch<T, string | StringOption>> | undefined,
    /**
     * The properties whose change loads the options again, like the kind whose connections a select offers. A chosen
     * value the new options don't have is cleared.
     */
    loadOptionsDependsOn: KeysSlot<M, T> | undefined,
    /**
     * Whether only the options can be the value, nothing else the user types.
     */
    restrictToOptions: boolean,
    /**
     * What an empty field says, like what an empty value means: a text, or a function of the values of the form that
     * resolves it in the injection context of the field.
     */
    placeholder: PropertyDescription<T, M> | undefined,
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