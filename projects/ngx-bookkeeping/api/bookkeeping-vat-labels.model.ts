import { VatMethod } from 'zibri-contract';

import { BookkeepingVatObstacleLabels } from './bookkeeping-vat-obstacle-labels.model';
import { BookkeepingVatReadingLabels } from './bookkeeping-vat-reading-labels.model';
import { BookkeepingVatReasonLabels } from './bookkeeping-vat-reason-labels.model';
import { BookkeepingVatRecordCase } from './bookkeeping-vat-record-case.type';

/**
 * The texts of the VAT of the books, the VAT method of `@service-soft/ngx-bookkeeping/vat-method` and the open questions
 * of `@service-soft/ngx-bookkeeping/vat-questions`, to translate them. Why something is asked comes from the api, in the
 * language of the request.
 */
export type BookkeepingVatLabels = {
    /**
     * The heading of the VAT method.
     */
    methodTitle: string,
    /**
     * What it says while no VAT method is chosen.
     */
    noMethod: string,
    /**
     * The button and the dialog that choose the VAT method.
     */
    chooseMethod: string,
    /**
     * The button and the dialog that replace the VAT method.
     */
    changeMethod: string,
    /**
     * What it says for a company that charges no VAT, like a small business, and never did in these books.
     */
    noVat: string,
    /**
     * The button and the dialog by which such a company starts to charge VAT.
     */
    startVat: string,
    /**
     * When the VAT is owed from the first day of a method on, the label of the method.
     */
    methodFrom: (day: string) => string,
    /**
     * When it was owed before the first method of the books.
     */
    methodBefore: (day: string) => string,
    /**
     * Which change of the VAT method the user chooses.
     */
    change: string,
    /**
     * What each change is called, by the method after it and its first day.
     */
    changes: Record<VatMethod, (day: string) => string>,
    /**
     * That the user chooses the method and its first day themselves.
     */
    otherChange: string,
    /**
     * When to choose that.
     */
    otherChangeHint: string,
    /**
     * That a change binds the company, until its last day.
     */
    boundUntil: (day: string) => string,
    /**
     * What the company writes to the tax office for a change.
     */
    letter: string,
    /**
     * The button that copies it.
     */
    copyLetter: string,
    /**
     * That it was copied, for screen readers.
     */
    letterCopied: string,
    /**
     * That it couldn't be copied.
     */
    copyLetterFailed: string,
    /**
     * What the methods mean, above the form.
     */
    methodText: string,
    /**
     * When the VAT is owed, the label of the method.
     */
    method: string,
    /**
     * What each method is called.
     */
    methods: Record<VatMethod, string>,
    /**
     * The first day of the method.
     */
    validFrom: string,
    /**
     * The hint below the first day of the method.
     */
    validFromHint: string,
    /**
     * How the VAT was owed before the first day of the method.
     */
    before: string,
    /**
     * The hint below it, why it is asked.
     */
    beforeHint: string,
    /**
     * The heading of the payments of the first day of the method nothing says the order of.
     */
    unorderedPayments: string,
    /**
     * Below it, why it is asked which of them came in first, and where to find out.
     */
    unorderedPaymentsText: string,
    /**
     * That a payment came in before the one that made the company charge VAT, an option of each of them.
     */
    paymentBefore: string,
    /**
     * That it is that one or came in after it, the other option.
     */
    paymentSince: string,
    /**
     * The heading of what choosing the method does.
     */
    preview: string,
    /**
     * What the preview says until the form says enough.
     */
    previewMissing: string,
    /**
     * What it says when the preview couldn't be loaded.
     */
    previewFailed: string,
    /**
     * The months of the preview, the header of their column and the name of the table.
     */
    month: string,
    /**
     * The VAT owed for what was sold.
     */
    outputTax: string,
    /**
     * The VAT deducted for what was bought.
     */
    inputTax: string,
    /**
     * The VAT owed less the VAT deducted.
     */
    payable: string,
    /**
     * How many entries say what they mean for the VAT by the method.
     */
    recordedEntries: string,
    /**
     * How many entries are posted to move VAT to other days or accounts.
     */
    correctingEntries: string,
    /**
     * How many questions are left to answer.
     */
    openQuestions: string,
    /**
     * How many issued invoices state their VAT wrongly after the change, which are among the questions.
     */
    invoicesToCorrect: string,
    /**
     * How many drafts of invoices state it wrongly.
     */
    draftsToChange: string,
    /**
     * How many recurring invoices do.
     */
    recurringInvoicesToChange: string,
    /**
     * That the months are incomplete while questions are open.
     */
    openQuestionsHint: string,
    /**
     * That the drafts and the recurring invoices can't be issued before they are changed.
     */
    draftsHint: string,
    /**
     * The button that saves the method.
     */
    saveMethod: string,
    /**
     * That the method was saved, for screen readers.
     */
    methodSaved: string,
    /**
     * The heading of the open questions.
     */
    questionsTitle: string,
    /**
     * What it says below the heading while there are any.
     */
    questionsText: string,
    /**
     * What it says while no question is open.
     */
    noQuestions: string,
    /**
     * What the pages of the questions are called for screen readers.
     */
    questionPages: string,
    /**
     * The day a document was received.
     */
    receivedOn: string,
    /**
     * The hint below the day a document was received.
     */
    receivedOnHint: string,
    /**
     * The hint below the first day of the work.
     */
    performanceStartHint: string,
    /**
     * Which cancelled invoice an invoice replaces.
     */
    replaces: string,
    /**
     * That an invoice replaces none.
     */
    replacesNone: string,
    /**
     * That an invoice replaces several cancelled invoices, or one that isn't offered.
     */
    replacesOther: string,
    /**
     * The numbers of the invoices it replaces, where the user names them.
     */
    replacedInvoiceNumbers: string,
    /**
     * The hint below the numbers.
     */
    replacedInvoiceNumbersHint: string,
    /**
     * The button that opens the receipt of an expense.
     */
    downloadReceipt: string,
    /**
     * The button that saves an answer.
     */
    saveAnswer: string,
    /**
     * That an answer was saved, for screen readers.
     */
    answerSaved: string,
    /**
     * The button that opens the form of what an entry means for the VAT.
     */
    describeEntry: string,
    /**
     * The button that opens the same form for an invoice whose reason for no VAT isn't clear, once it is exempt from it.
     */
    describeExempt: string,
    /**
     * The heading of that form.
     */
    recordsTitle: (entry: string) => string,
    /**
     * What it says above the form, that it is filled in from the entry.
     */
    recordsText: string,
    /**
     * What an entry means for the VAT, the label of the records.
     */
    records: string,
    /**
     * What the lines of an entry mean for the VAT, the label of the sentences below them.
     */
    vatOfEntry: string,
    /**
     * What the lines say, a sentence each.
     */
    readings: BookkeepingVatReadingLabels,
    /**
     * The month the VAT of a sentence counts in, which it goes on with.
     */
    countsIn: (month: string) => string,
    /**
     * That the VAT counts in the month the customer pays in.
     */
    countsOncePaid: string,
    /**
     * That the month depends on the day the document was received, while the form asks for it.
     */
    countsOnceReceived: string,
    /**
     * That VAT on something bought isn't deducted yet.
     */
    deductedLater: string,
    /**
     * What keeps the lines from saying what the VAT is for.
     */
    obstacles: BookkeepingVatObstacleLabels,
    /**
     * The button that takes the VAT out of revenue booked with it.
     */
    splitVat: (rate: string) => string,
    /**
     * The button that adds the VAT to revenue booked without it.
     */
    addVat: (rate: string) => string,
    /**
     * The button that moves the VAT to the account it belongs on.
     */
    moveVat: (account: string) => string,
    /**
     * The button that lets the user describe the VAT themselves.
     */
    describeByHand: string,
    /**
     * The button that takes the VAT from the lines again.
     */
    takeFromLines: string,
    /**
     * Why an entry takes VAT back, where no account says it.
     */
    reason: string,
    /**
     * What the reasons are called.
     */
    reasons: BookkeepingVatReasonLabels,
    /**
     * The button that adds a record.
     */
    addRecord: string,
    /**
     * What a record is of.
     */
    recordCase: string,
    /**
     * What each kind of record is called.
     */
    recordCases: Record<BookkeepingVatRecordCase, string>,
    /**
     * What was bought, for VAT the company owes itself instead of the supplier, and for import VAT.
     */
    purchaseKind: string,
    /**
     * What was sold, for something sold without VAT that isn't exempt.
     */
    saleKind: string,
    /**
     * The hint below what was sold with VAT or exempt from it, that a return states it apart.
     */
    statedKindHint: string,
    /**
     * The VAT ID of the customer of something sold without VAT.
     */
    customerVatNumber: string,
    /**
     * The hint below it for something that is only free of VAT with it.
     */
    customerVatNumberNeeded: string,
    /**
     * The hint below it for something whose customer may tell it later.
     */
    customerVatNumberOpen: string,
    /**
     * Why a customer is a business although the check of its VAT ID says otherwise.
     */
    vatNumberExplanation: string,
    /**
     * The hint below it, with an example.
     */
    vatNumberExplanationHint: string,
    /**
     * What says that the VAT ID of a customer is valid, by when it was checked, like '03/31/2026, 02:30 PM'.
     */
    vatNumberValid: (checkedAt: string) => string,
    /**
     * What says that the office can't be reached that checks it.
     */
    vatNumberOpen: string,
    /**
     * What says that the VAT ID isn't valid, and why the customer is a business all the same is known.
     */
    vatNumberExplained: string,
    /**
     * The hint of the first day of what an entry books, while the month its VAT counts in depends on it.
     */
    performanceNeeded: string,
    /**
     * That the month depends on that day, while it is missing.
     */
    countsOncePerformed: string,
    /**
     * That input tax is deducted in the month its VAT is owed in.
     */
    deductedAlike: string,
    /**
     * The question of the api about the VAT of something bought or sold, with the accounts it is booked on.
     */
    purchaseQuestion: (question: string, accounts: string) => string,
    /**
     * That an entry with something bought isn't posted, while its answer needs an expense.
     */
    purchaseNeedsExpense: string,
    /**
     * The same for an entry that is posted already.
     */
    postedPurchaseNeedsExpense: string,
    /**
     * What to do about something sold with VAT that no line has.
     */
    saleNeedsVat: string,
    /**
     * The same for an entry that is posted already.
     */
    postedSaleNeedsVat: string,
    /**
     * That an entry isn't posted, while no line has the VAT of something it sells.
     */
    saleWithoutVat: string,
    /**
     * The VAT rate of a record in percent.
     */
    rate: string,
    /**
     * The amount before tax of a record.
     */
    net: string,
    /**
     * The VAT of a record.
     */
    tax: string,
    /**
     * The hint below the amounts, that they are below zero where something is taken back.
     */
    amountHint: string,
    /**
     * The account the VAT is booked on.
     */
    vatAccount: string,
    /**
     * The hint below it that the posting rules name no account for such VAT.
     */
    vatAccountMissing: string,
    /**
     * When the VAT of a record is owed or deducted, or what was sold without VAT is stated.
     */
    owed: string,
    /**
     * That it follows from the days of the entry.
     */
    owedByEntry: string,
    /**
     * That it is on another day.
     */
    owedOnDay: string,
    /**
     * That it waits for a payment.
     */
    owedOncePaid: string,
    /**
     * The day it is owed or deducted on.
     */
    owedOn: string,
    /**
     * The hint below that day for something bought.
     */
    owedOnHint: string,
    /**
     * That it takes back VAT of what will not be paid.
     */
    writtenOff: string,
    /**
     * That it is of money received before the company charged VAT.
     */
    receivedUntaxed: string,
    /**
     * The country the supplier of a document is based in.
     */
    supplierCountry: string,
    /**
     * The hint of that country while it follows from the VAT ID of the supplier.
     */
    supplierCountryHint: string,
    /**
     * The hint of an answer that is the one of the last document of the supplier, by its number.
     */
    reasonProposed: (documentNumber: string) => string,
    /**
     * An answer by which the company owes the VAT itself, by its name and the rate, like '19%'.
     */
    reasonOwed: (reason: string, rate: string) => string,
    /**
     * An answer by which the company owes the VAT itself, by its name and a rate of 0, like '0%'.
     */
    reasonZeroRate: (reason: string, rate: string) => string,
    /**
     * When a VAT rate the company owes applies instead of the usual one, by the two, like '7%' and '19%'.
     */
    reasonOtherRate: (rate: string, usualRate: string) => string,
    /**
     * The VAT rate the company owes itself instead of the supplier.
     */
    owedRate: string,
    /**
     * The hint of that rate.
     */
    owedRateHint: string
};