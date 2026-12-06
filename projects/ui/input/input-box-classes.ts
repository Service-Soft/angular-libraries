import { InputSize } from './input-size.type';

/**
 * The tailwind classes of a box that looks like the native input of the other controls and holds inputs of its own,
 * like the chips and the text of a chips input or the start and the end of a date range. The inputs inside only hold
 * their text. The focus ring shows while one of them is focused, not while a button inside is, which has a ring of its
 * own. Invalid and disabled are states of the inputs, which the box reads with has-. Add the classes of its background
 * and its size.
 */
// disabled by its inputs only: a button inside is disabled as well while the inputs are read only, which must not look
// disabled.
export const INPUT_BOX_CLASSES: string = `
    flex w-full flex-wrap items-center gap-1.5 rounded-input border border-outline text-body text-on-surface transition
    hover:border-on-surface-variant
    has-[input:focus]:outline-2 has-[input:focus]:-outline-offset-1 has-[input:focus]:outline-primary
    has-[input:disabled]:pointer-events-none has-[input:disabled]:opacity-50
    has-aria-invalid:border-error
    has-aria-invalid:hover:border-error
    has-aria-invalid:has-[input:focus]:outline-error
`;

/**
 * The tailwind classes of the background of a box of inputs, by whether its inputs are read only, like the other
 * controls.
 */
export const INPUT_BOX_BACKGROUND_CLASSES: Record<'editable' | 'readonly', string> = {
    editable: 'bg-surface',
    readonly: 'bg-surface-container'
};

/**
 * The tailwind classes of the size of a box of inputs: as high as the other inputs of the size, with less padding
 * than theirs, as the inputs inside have their own.
 */
export const INPUT_BOX_SIZE_CLASSES: Record<InputSize, string> = {
    sm: 'min-h-8 px-1 py-0',
    md: 'min-h-10 px-1.5 py-0.5',
    lg: 'min-h-12 px-2.5 py-1.5'
};