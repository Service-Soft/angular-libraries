import { SeoConfig } from './seo-config.model';

/**
 * What provideSeoConfig is given: the origin, and the name, a default image and the languages of the site if you like.
 */
export type SeoConfigChanges = Pick<SeoConfig, 'origin'> & Partial<Omit<SeoConfig, 'origin'>>;