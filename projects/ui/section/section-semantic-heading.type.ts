/**
 * Which text of the header of a section is its heading, which screen readers and search engines read as one:
 * `'heading'`, the large text, `'eyebrow'`, the small text above it, like 'Treatments' on a page whose large text is a
 * question, or `'none'`, where both are text, like an intro whose page has its heading below it, in a tab.
 */
export type SectionSemanticHeading = 'heading' | 'eyebrow' | 'none';