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
     * The texts of the view.
     */
    labels: EBilanzLabels
};
