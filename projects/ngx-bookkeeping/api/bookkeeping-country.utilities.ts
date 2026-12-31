import { InputOption } from '@service-soft/ui/input';

/**
 * The codes of the countries and territories of ISO 3166-1, and Kosovo, whose code the EU uses as well.
 */
const COUNTRY_IDS: string[] = [
    'AD', 'AE', 'AF', 'AG', 'AI', 'AL', 'AM', 'AO', 'AQ', 'AR', 'AS', 'AT', 'AU', 'AW', 'AX', 'AZ', 'BA', 'BB', 'BD', 'BE', 'BF', 'BG', 'BH',
    'BI', 'BJ', 'BL', 'BM', 'BN', 'BO', 'BQ', 'BR', 'BS', 'BT', 'BV', 'BW', 'BY', 'BZ', 'CA', 'CC', 'CD', 'CF', 'CG', 'CH', 'CI', 'CK', 'CL',
    'CM', 'CN', 'CO', 'CR', 'CU', 'CV', 'CW', 'CX', 'CY', 'CZ', 'DE', 'DJ', 'DK', 'DM', 'DO', 'DZ', 'EC', 'EE', 'EG', 'EH', 'ER', 'ES', 'ET',
    'FI', 'FJ', 'FK', 'FM', 'FO', 'FR', 'GA', 'GB', 'GD', 'GE', 'GF', 'GG', 'GH', 'GI', 'GL', 'GM', 'GN', 'GP', 'GQ', 'GR', 'GS', 'GT', 'GU',
    'GW', 'GY', 'HK', 'HM', 'HN', 'HR', 'HT', 'HU', 'ID', 'IE', 'IL', 'IM', 'IN', 'IO', 'IQ', 'IR', 'IS', 'IT', 'JE', 'JM', 'JO', 'JP', 'KE',
    'KG', 'KH', 'KI', 'KM', 'KN', 'KP', 'KR', 'KW', 'KY', 'KZ', 'LA', 'LB', 'LC', 'LI', 'LK', 'LR', 'LS', 'LT', 'LU', 'LV', 'LY', 'MA', 'MC',
    'MD', 'ME', 'MF', 'MG', 'MH', 'MK', 'ML', 'MM', 'MN', 'MO', 'MP', 'MQ', 'MR', 'MS', 'MT', 'MU', 'MV', 'MW', 'MX', 'MY', 'MZ', 'NA', 'NC',
    'NE', 'NF', 'NG', 'NI', 'NL', 'NO', 'NP', 'NR', 'NU', 'NZ', 'OM', 'PA', 'PE', 'PF', 'PG', 'PH', 'PK', 'PL', 'PM', 'PN', 'PR', 'PS', 'PT',
    'PW', 'PY', 'QA', 'RE', 'RO', 'RS', 'RU', 'RW', 'SA', 'SB', 'SC', 'SD', 'SE', 'SG', 'SH', 'SI', 'SJ', 'SK', 'SL', 'SM', 'SN', 'SO', 'SR',
    'SS', 'ST', 'SV', 'SX', 'SY', 'SZ', 'TC', 'TD', 'TF', 'TG', 'TH', 'TJ', 'TK', 'TL', 'TM', 'TN', 'TO', 'TR', 'TT', 'TV', 'TW', 'TZ', 'UA',
    'UG', 'UM', 'US', 'UY', 'UZ', 'VA', 'VC', 'VE', 'VG', 'VI', 'VN', 'VU', 'WF', 'WS', 'XK', 'YE', 'YT', 'ZA', 'ZM', 'ZW'
];

/**
 * The prefixes of VAT IDs that differ from the code of the country.
 */
const COUNTRIES_OF_PREFIXES: Partial<Record<string, string>> = { EL: 'GR', XI: 'GB' };

/**
 * The prefixes that name no country, of the One-Stop-Shop, of which IM is the code of the Isle of Man as well.
 */
const OTHER_PREFIXES: ReadonlySet<string> = new Set(['EU', 'IM']);

/**
 * The countries a supplier can be based in, named by the browser in the language of the app.
 */
export abstract class BookkeepingCountryUtilities {
    /**
     * Resolves the countries as the options of a select, by their names.
     * @param locale - The language of the app.
     * @param countryId - The country chosen already, which is offered also when it is none of ISO 3166-1.
     * @returns The options, whose values are the codes.
     */
    static resolveOptions(locale: string, countryId: string | undefined): InputOption<string>[] {
        const ids: string[] = countryId == undefined || COUNTRY_IDS.includes(countryId) ? COUNTRY_IDS : [...COUNTRY_IDS, countryId];
        return ids
            .map(id => ({ label: this.resolveName(id, locale), value: id }))
            .sort((a, b) => a.label.localeCompare(b.label, locale));
    }

    /**
     * Finds the country a VAT ID is one of, by the letters it starts with, like `IE` or `EL` for Greece.
     * @param vatId - The VAT ID, also while it is still typed.
     * @returns The code of the country, or undefined for a VAT ID that names none.
     */
    static findIdOfVatId(vatId: string | null | undefined): string | undefined {
        const prefix: string = (vatId ?? '').trim().slice(0, 2)
            .toUpperCase();
        const countryId: string = COUNTRIES_OF_PREFIXES[prefix] ?? prefix;
        return !OTHER_PREFIXES.has(prefix) && COUNTRY_IDS.includes(countryId) ? countryId : undefined;
    }

    /**
     * Finds the country to fill in once the user changed a VAT ID: only one the VAT ID named not before, so that a country the
     * user chose stays while they correct a digit.
     * @param vatId - The VAT ID.
     * @param previous - The VAT ID before the change.
     * @returns The code of the country, or undefined to leave the one there is.
     */
    static findIdOfNewVatId(vatId: string | null | undefined, previous: string | null | undefined): string | undefined {
        const countryId: string | undefined = this.findIdOfVatId(vatId);
        return countryId === this.findIdOfVatId(previous) ? undefined : countryId;
    }

    /**
     * Resolves the name of a country.
     * @param countryId - Its code.
     * @param locale - The language of the app.
     * @returns The name, or the code for one without.
     */
    static resolveName(countryId: string, locale: string): string {
        // an api may keep a code that isn't one, which the browser throws at
        return /^[A-Z]{2}$/.test(countryId) ? new Intl.DisplayNames(locale, { type: 'region' }).of(countryId) ?? countryId : countryId;
    }
}