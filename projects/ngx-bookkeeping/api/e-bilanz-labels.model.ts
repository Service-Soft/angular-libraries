import { EBilanzAccountMappingsLabels } from './e-bilanz-account-mappings-labels.model';
import { EBilanzCertificateLabels } from './e-bilanz-certificate-labels.model';
import { EBilanzCommonLabels } from './e-bilanz-common-labels.model';
import { EBilanzFilingLabels } from './e-bilanz-filing-labels.model';
import { EBilanzPreparationLabels } from './e-bilanz-preparation-labels.model';
import { EBilanzRecordsLabels } from './e-bilanz-records-labels.model';
import { EBilanzReviewLabels } from './e-bilanz-review-labels.model';

/**
 * The texts of the E-Bilanz, to translate them, by the part of it that shows them.
 */
export type EBilanzLabels = {
    /**
     * The texts around its parts: its heading, its status, its tabs and the steps of filing it.
     */
    common: EBilanzCommonLabels,
    /**
     * The texts of the step that prepares it.
     */
    preparation: EBilanzPreparationLabels,
    /**
     * The texts of what it needs and of its content.
     */
    review: EBilanzReviewLabels,
    /**
     * The texts of the steps that send it, download it and mark it as filed by hand.
     */
    filing: EBilanzFilingLabels,
    /**
     * The texts of its records.
     */
    records: EBilanzRecordsLabels,
    /**
     * The texts of the account mappings.
     */
    accountMappings: EBilanzAccountMappingsLabels,
    /**
     * The texts of the ELSTER certificate.
     */
    certificate: EBilanzCertificateLabels
};
