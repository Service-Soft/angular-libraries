/**
 * The IBANs of bank accounts: checked in the browser before an account is added, and shown in groups of four.
 */
export abstract class BankIbanUtilities {
    /**
     * Writes an IBAN in capitals and without spaces, as the api stores it.
     * @param iban - The IBAN as typed, like 'de89 3704 0044 0532 0130 00'.
     * @returns The IBAN, like 'DE89370400440532013000'.
     */
    static normalize(iban: string): string {
        return iban.replaceAll(/\s+/g, '').toUpperCase();
    }

    /**
     * Finds the IBANs of the accounts a CAMT.053 file has statements of, which the api imports each statement into.
     * @param xml - The content of the file.
     * @returns Each IBAN once, normalized, in the order of the statements; none for a file that is no CAMT.053.
     */
    static findInCamt(xml: string): string[] {
        const document: Document = new DOMParser().parseFromString(xml, 'application/xml');
        // by local name, as each version of CAMT.053 has a namespace of its own.
        const ibans: string[] = [...document.getElementsByTagNameNS('*', 'Stmt')].flatMap(statement => {
            const iban: string | undefined = [...statement.children]
                .find(child => child.localName === 'Acct')?.getElementsByTagNameNS('*', 'IBAN')[0]?.textContent;
            return iban ? [this.normalize(iban)] : [];
        });
        return [...new Set(ibans)];
    }

    /**
     * Writes an IBAN in groups of four, as it is printed.
     * @param iban - The IBAN, in any spacing.
     * @returns The IBAN, like 'DE89 3704 0044 0532 0130 00'.
     */
    static format(iban: string): string {
        return this.normalize(iban).replaceAll(/(.{4})(?=.)/g, '$1 ');
    }

    /**
     * Whether an IBAN is one: a country code, its check digits and up to 30 letters and digits, whose check digits
     * prove it has no typing error (ISO 13616, modulo 97).
     * @param iban - The IBAN, in any spacing and case.
     * @returns True for a valid IBAN.
     */
    static isValid(iban: string): boolean {
        const normalized: string = this.normalize(iban);
        if (!/^[A-Z]{2}\d{2}[A-Z\d]{11,30}$/.test(normalized)) {
            return false;
        }
        // the country and the check digits move to the end, and every letter becomes its two digits, A as 10.
        const digits: string = [...`${normalized.slice(4)}${normalized.slice(0, 4)}`]
            .map(character => Number.parseInt(character, 36).toString())
            .join('');
        // the remainder digit by digit, as the number has far more digits than a number holds exactly.
        let remainder: number = 0;
        for (const digit of digits) {
            remainder = ((remainder * 10) + Number(digit)) % 97;
        }
        return remainder === 1;
    }
}