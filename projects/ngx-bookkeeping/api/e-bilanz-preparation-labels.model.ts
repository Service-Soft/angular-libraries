import { EBilanzCorrectionStatus } from './e-bilanz-correction-status.type';

/**
 * The texts of the step of the details of the E-Bilanz.
 */
export type EBilanzPreparationLabels = {
    /**
     * The text of the step.
     */
    preparationText: string,
    /**
     * The select of which balance sheet the E-Bilanz states.
     */
    accountingStandard: string,
    /**
     * The hint below that select.
     */
    accountingStandardHint: string,
    /**
     * Where the balance sheet proposed comes from, with the fiscal year it was filed for, before the hint of the
     * select.
     */
    accountingStandardProposedFrom: (fiscalYear: string) => string,
    /**
     * Why the Einheitsbilanz is proposed while no filed E-Bilanz of an earlier fiscal year names a balance sheet, before
     * the hint of the select.
     */
    accountingStandardProposedDefault: string,
    /**
     * The hint of the select while the api proposes the commercial balance sheet with its reconciliation to the tax
     * balance sheet, the only one it offers then: why the books need it.
     */
    accountingStandardCommercialHint: string,
    /**
     * The choice of what a correction of a filed E-Bilanz corrects.
     */
    revisionStatus: string,
    /**
     * The hint below that choice.
     */
    revisionStatusHint: string,
    /**
     * What each option of that choice is called.
     */
    revisionStatuses: Record<EBilanzCorrectionStatus, string>,
    /**
     * When each option of that choice applies, in plain words.
     */
    revisionStatusDescriptions: Record<EBilanzCorrectionStatus, string>,
    /**
     * The heading of the figures of the statement of changes in fixed assets the books don't hold.
     */
    fixedAssetFigures: string,
    /**
     * The text above those figures.
     */
    fixedAssetFiguresText: string,
    /**
     * The name of the figures of one position, with what it is called.
     */
    figuresOf: (position: string) => string,
    /**
     * Why the review can't go on to filing, and filing is disabled: the preview of the details still needs something.
     */
    previewHasFindings: string
};