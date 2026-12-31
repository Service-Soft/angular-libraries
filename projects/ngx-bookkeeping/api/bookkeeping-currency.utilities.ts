import { InputOption } from '@service-soft/ui/input';

/**
 * The codes of the currencies of ISO 4217 a document can be in, without those of funds, metals and tests.
 */
const CURRENCIES: string[] = [
    'AED', 'AFN', 'ALL', 'AMD', 'AOA', 'ARS', 'AUD', 'AWG', 'AZN', 'BAM', 'BBD', 'BDT', 'BHD', 'BIF', 'BMD', 'BND', 'BOB', 'BRL', 'BSD', 'BTN',
    'BWP', 'BYN', 'BZD', 'CAD', 'CDF', 'CHF', 'CLP', 'CNY', 'COP', 'CRC', 'CUP', 'CVE', 'CZK', 'DJF', 'DKK', 'DOP', 'DZD', 'EGP', 'ERN', 'ETB',
    'EUR', 'FJD', 'FKP', 'GBP', 'GEL', 'GHS', 'GIP', 'GMD', 'GNF', 'GTQ', 'GYD', 'HKD', 'HNL', 'HTG', 'HUF', 'IDR', 'ILS', 'INR', 'IQD', 'IRR',
    'ISK', 'JMD', 'JOD', 'JPY', 'KES', 'KGS', 'KHR', 'KMF', 'KPW', 'KRW', 'KWD', 'KYD', 'KZT', 'LAK', 'LBP', 'LKR', 'LRD', 'LSL', 'LYD', 'MAD',
    'MDL', 'MGA', 'MKD', 'MMK', 'MNT', 'MOP', 'MRU', 'MUR', 'MVR', 'MWK', 'MXN', 'MYR', 'MZN', 'NAD', 'NGN', 'NIO', 'NOK', 'NPR', 'NZD', 'OMR',
    'PAB', 'PEN', 'PGK', 'PHP', 'PKR', 'PLN', 'PYG', 'QAR', 'RON', 'RSD', 'RUB', 'RWF', 'SAR', 'SBD', 'SCR', 'SDG', 'SEK', 'SGD', 'SHP', 'SLE',
    'SOS', 'SRD', 'SSP', 'STN', 'SVC', 'SYP', 'SZL', 'THB', 'TJS', 'TMT', 'TND', 'TOP', 'TRY', 'TTD', 'TWD', 'TZS', 'UAH', 'UGX', 'USD', 'UYU',
    'UZS', 'VED', 'VES', 'VND', 'VUV', 'WST', 'XAF', 'XCD', 'XCG', 'XOF', 'XPF', 'YER', 'ZAR', 'ZMW', 'ZWG'
];

/**
 * The currencies a document can state its amounts in, named by the browser in the language of the app.
 */
export abstract class BookkeepingCurrencyUtilities {
    /**
     * Resolves the currencies as the options of a select, by their codes, which a document states.
     * @param locale - The language of the app.
     * @param currency - The currency chosen already, which is offered also when it isn't one of the list.
     * @returns The options, like 'USD US Dollar', whose values are the codes.
     */
    static resolveOptions(locale: string, currency: string | undefined): InputOption<string>[] {
        const names: Intl.DisplayNames = new Intl.DisplayNames(locale, { type: 'currency', fallback: 'none' });
        const codes: string[] = currency == undefined || CURRENCIES.includes(currency) ? CURRENCIES : [currency, ...CURRENCIES];
        return codes.map(code => {
            // an api may keep a code that isn't one, which the browser throws at
            const name: string | undefined = /^[A-Z]{3}$/.test(code) ? names.of(code) : undefined;
            return { label: name == undefined ? code : `${code} ${name}`, value: code };
        });
    }
}
