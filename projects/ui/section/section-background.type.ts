/**
 * The background of a section: the surface of the page, the container color that sets it apart from the sections
 * around it, a colored surface, whose content takes the on- colors of it, or inverse, a dark section in both modes, whose
 * content is that of dark mode.
 */
export type SectionBackground = 'surface' | 'surface-container' | 'primary' | 'secondary' | 'inverse';