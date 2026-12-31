import { BookkeepingLink } from './bookkeeping-link.type';
import { EBilanzLabels } from './e-bilanz-labels.model';
import { EBilanzPaths } from './e-bilanz-paths.model';

/**
 * Where the E-Bilanz is, and the values its view uses. The days, the amounts and the heading level are those of the
 * books, of provideBookkeepingConfig.
 */
export type EBilanzConfig = {
    /**
     * The url of the E-Bilanz routes of your api, like 'https://api.example.com/e-bilanz'. Undefined until
     * provideEBilanzConfig sets it, which every request of the E-Bilanz needs.
     */
    baseUrl: string | undefined,
    /**
     * The paths of the routes below the baseUrl.
     */
    paths: EBilanzPaths,
    /**
     * Whether the user may prepare and download the E-Bilanz, like with `bookkeeping.e-bilanz.prepare`, which the view
     * shows its buttons by while its `canPrepare` isn't set. False by default.
     */
    canPrepare: boolean,
    /**
     * Whether the user may send the E-Bilanz and mark it as filed by hand, like with `bookkeeping.e-bilanz.transmit`,
     * which the view shows its buttons by while its `canTransmit` isn't set. False by default.
     */
    canTransmit: boolean,
    /**
     * Whether the user may map accounts and upload the certificate, like with `bookkeeping.e-bilanz.manage`, which the
     * view shows their tabs by while its `canManage` isn't set. False by default.
     */
    canManage: boolean,
    /**
     * Whether the api records the E-Bilanz of a fiscal year as filed elsewhere, `POST fiscal-years/:id/filed-elsewhere`
     * with `filedElsewhereRoute` of the `EBilanzController` of zibri, like for the fiscal years filed with another
     * program before the books were kept here. The first step offers it to a user who may send while the E-Bilanz has no
     * records. False by default.
     */
    apiRecordsFiledElsewhere: boolean,
    /**
     * The route of the journal of your app, like `['/bookkeeping/journal']`, which a finding fixed there links to: a
     * balance sheet that states nothing, as the books lack their opening balances (zibri 3.5). Undefined by default,
     * without a link.
     */
    journalLink: BookkeepingLink | undefined,
    /**
     * The route of the register of the fixed assets of your app, like `['/bookkeeping/fixed-assets']`, which the
     * statement of changes in fixed assets links to, saying that an asset the books hold nothing of in the year is
     * stated only from it (zibri 3.5). Undefined by default, without the link and the text, as for an api without the
     * register.
     */
    fixedAssetsLink: BookkeepingLink | undefined,
    /**
     * The texts of the view.
     */
    labels: EBilanzLabels
};