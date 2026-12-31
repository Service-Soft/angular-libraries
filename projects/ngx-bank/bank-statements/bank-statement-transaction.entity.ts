import { inject } from '@angular/core';
import { BANK_CONFIG, BankCommonLabels } from '@service-soft/ngx-bank/api';
import { Property } from '@service-soft/ngx-entity/entity';
import { BankTransactionModel } from 'zibri-contract';

/**
 * What the dialog of a statement shows of its transactions.
 */
type BankStatementTransactionShown = Pick<
    BankTransactionModel,
    'id' | 'bookingDate' | 'counterpartyName' | 'remittanceInformation' | 'amount' | 'currency'
>;

/**
 * A transaction first imported with a statement, as the table in the dialog of the statement shows it. Its texts are
 * the ones of provideBankConfig.
 */
export class BankStatementTransaction implements BankStatementTransactionShown {
    /**
     * The id the api gave the transaction.
     */
    @Property.string({ displayName: 'Id', format: 'uuid', omitForCreate: true, readonly: true, display: false })
    id!: string;

    /**
     * The day it was booked on.
     */
    @Property.date({ displayName: () => getLabels().bookingDate })
    bookingDate!: Date;

    /**
     * Who paid or was paid, when the bank names them.
     */
    @Property.string({ displayName: () => getLabels().counterparty, required: false })
    counterpartyName?: string | null;

    /**
     * The text the payer gave it.
     */
    @Property.string({ displayName: () => getLabels().remittanceInformation, required: false })
    remittanceInformation?: string | null;

    /**
     * Its amount, a decimal string, negative for money paid.
     */
    @Property.string({ displayName: () => getLabels().amount })
    amount!: string;

    /**
     * The currency of the amount, like 'EUR', which the table shows it in.
     */
    currency!: string;
}

/**
 * Gets the texts the views of the bank share, as a text of the table runs in its injection context.
 * @returns The texts.
 */
function getLabels(): BankCommonLabels {
    return inject(BANK_CONFIG).labels.common;
}