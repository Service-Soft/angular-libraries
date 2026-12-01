import { EBilanzLabels } from './e-bilanz-labels.model';

/**
 * The texts of the E-Bilanz to change, by the part of it that shows them. Each text left out keeps its default.
 */
export type EBilanzLabelsChanges = {
    [Part in keyof EBilanzLabels]?: Partial<EBilanzLabels[Part]>
};
