import { EBilanzRevisionStatus } from 'zibri-contract';

/**
 * How an E-Bilanz corrects the one filed before it: each revision status but `original`, which only the first
 * E-Bilanz of a fiscal year states.
 */
export type EBilanzCorrectionStatus = Exclude<EBilanzRevisionStatus, EBilanzRevisionStatus.ORIGINAL>;
