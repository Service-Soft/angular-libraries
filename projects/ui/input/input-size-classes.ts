import { InputSize } from './input-size.type';

/**
 * The tailwind classes of the height and the padding of a native input of each size: a min-h like buttons, so an input
 * and a button of the same size line up.
 */
export const INPUT_SIZE_CLASSES: Record<InputSize, string> = {
    sm: 'min-h-8 px-2.5 py-0.5',
    md: 'min-h-10 px-3 py-1.5',
    lg: 'min-h-12 px-4 py-2.5'
};