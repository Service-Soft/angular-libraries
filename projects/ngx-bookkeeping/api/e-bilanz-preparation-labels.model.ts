import { EBilanzCorrectionStatus } from './e-bilanz-correction-status.type';

/**
 * The texts of the step that prepares the E-Bilanz.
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
     * Why a correction can't be previewed: what it corrects isn't chosen.
     */
    revisionStatusMissing: string,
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
     * The button that previews the E-Bilanz.
     */
    preview: string,
    /**
     * Why it can't be previewed: no balance sheet is chosen.
     */
    accountingStandardMissing: string,
    /**
     * The button that prepares the E-Bilanz.
     */
    prepare: string,
    /**
     * What the view says once the preview shows.
     */
    previewed: string,
    /**
     * Why the E-Bilanz can't be prepared from the preview: it still needs something.
     */
    previewHasFindings: string,
    /**
     * Why the E-Bilanz can't be prepared: there is no preview of what the step holds now.
     */
    previewMissing: string,
    /**
     * What the view says once the E-Bilanz was prepared.
     */
    preparedAnnouncement: string
};
