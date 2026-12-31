import { describe, expect, test } from 'vitest';

import { ExpenseTaxTotalUtilities } from './expense-tax-total.utilities';

describe('ExpenseTaxTotalUtilities', () => {
    test.each<[number, number, number]>([
        // 10.50 x 19 % = 1.995
        [1050, 19, 200],
        [-1050, 19, -200],
        // 0.50 x 5.5 % = 0.0275
        [50, 5.5, 3],
        [10_000, 0, 0]
    ])('calculates the VAT of %i at %f %', (net, rate, tax) => {
        expect(ExpenseTaxTotalUtilities.calculateTax(net, rate)).toBe(tax);
    });

    test.each<[number, number, number]>([
        [11_900, 19, 10_000],
        // 0.99 / 1.19 = 0.8319
        [99, 19, 83],
        [-99, 19, -83],
        [500, 0, 500]
    ])('calculates the net of %i at %f %', (gross, rate, net) => {
        expect(ExpenseTaxTotalUtilities.calculateNet(gross, rate)).toBe(net);
    });

    // five cents for little, 1 % of the VAT for more, and one euro for a lot, as the api takes it
    test.each<[rate: number, net: number, tax: number, boolean]>([
        [19, 20, 3.85, false],
        [19, 20, 3.74, true],
        [19, 200, 37.62, false],
        [19, 200, 38.39, true],
        [19, 1000, 191, false],
        [19, 1000, 191.01, true],
        [19, -20, -3.85, false],
        [19, -20, -3.86, true],
        [0, 100, 0, false],
        [0, 100, 0.01, true]
    ])('knows whether the VAT of %f %% of %f may be %f', (rate, net, tax, expected) => {
        expect(ExpenseTaxTotalUtilities.isTaxOff({ rate, net, tax }, 2)).toBe(expected);
    });
});