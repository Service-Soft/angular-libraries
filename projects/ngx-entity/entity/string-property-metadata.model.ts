import { BasePropertyMetadata, BasePropertyMetadataInput } from './base-property-metadata.model';
import { EntityOptionsLoader } from './entity-options-loader.type';
import { EnumLabels } from './enum-labels.type';

/**
 * The formats of a string, like in zibri. `phone` is a number in international format, like '+4915112345678'.
 */
export type StringFormat = 'uuid' | 'email' | 'phone';

/**
 * How the field of a string shows: one line, several for a longer text, one line that suggests its options, or a select
 * of its options with 'dropdown'. A string with an enum is a select, or its members as one row of segments or as cards
 * to choose from with 'segmented' or 'cards', which need an enum.
 */
export type StringDisplayStyle = 'line' | 'textarea' | 'autocomplete' | 'dropdown' | 'segmented' | 'cards';

/**
 * One of the texts the field of a string offers, with a label of its own, like the name of an entity whose id the
 * property keeps. A plain string is its own label.
 */
export type StringOption = {
    /**
     * What the option shows, like 'Nextcloud'.
     */
    label: string,
    /**
     * The text the property takes when the option is chosen.
     */
    value: string
};

/**
 * The texts the field of a string offers: a list, or a function of the entity that resolves it.
 */
export type StringOptions<T> = (string | StringOption)[] | ((entity: Partial<T>) => (string | StringOption)[]);

/**
 * What a string property says about itself, with every value set.
 */
export type StringPropertyMetadata<T> = BasePropertyMetadata<T, string> & {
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
    regex: RegExp | string | undefined,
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
    options: StringOptions<T> | undefined,
    /**
     * Loads the texts the field offers, like from the server, in place of options: once when the field shows.
     */
    loadOptions: EntityOptionsLoader<T, string | StringOption> | undefined,
    /**
     * Whether only the options can be the value, nothing else the user types.
     */
    restrictToOptions: boolean,
    /**
     * Whether the value is a password, like zibri's password strings: the field hides it, the form of an existing entity
     * starts empty and keeps the stored one while it stays empty, and the entity read from the server never has it.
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
    autocomplete: string | undefined
};

/**
 * What a string property says about itself: its label, and every other value that differs from its default.
 */
export type StringPropertyMetadataInput<T> = BasePropertyMetadataInput<T, string>
    & Partial<Omit<StringPropertyMetadata<T>, keyof BasePropertyMetadata<T, string> | 'type'>>;