# Changelog

## 22.5.1

### Breaking changes
- The form of an expense asks when what it is for was done, `performanceStart` and `performanceEnd` of `ExpenseData` of
  zibri 3.5, which decides the fiscal year it counts in: `Expense` has the required `performanceStart`, filled in from
  an e-invoice that states it. A draft without it needs it once it is changed.
- `provideBookkeepingConfig` provides the `BookkeepingService` and the `BookkeepingSourceDocumentService` as well, and
  `provideEBilanzConfig` the `EBilanzService`, so the views and their dialogs use the config of the injector it is in,
  like a route, where they used the one of the application before. An app that extends one of the services provides
  its own after the config, in the same providers, with `useClass`.
- `FiscalYearService`, `ExpenseService`, `JournalEntryService` and `EBilanzAccountMappingService` aren't provided in
  the root anymore: the views provide their own, and a component that injects one adds it to its `providers`.
- `provideAnnualStatementObligationActions` checks the obligations with actions once the injector it is in is
  created, with the `BookkeepingService` there, so it goes on the route of the books beside their config. An obligation
  without an action goes to the `ErrorHandler` of the app in dev mode as well, instead of failing the start of the
  app, which doesn't wait for the check anymore.
- Refusals of the api and downloads that failed go to the `ErrorHandler` of the app, like those of ngx-entity, instead
  of a message in the view, with `showDialogErrorHandler` of `@service-soft/ngx-error-handling` in a dialog: adding
  and removing a receipt of an entry, the details and posting rules of a fiscal year, adding one, starting an annual
  statement, marking an obligation, recording a notice, the deposit of the disclosure, uploading the certificate of
  the E-Bilanz and every download. A page that couldn't be loaded still says so, and the results of filing the
  E-Bilanz still show in its steps. The labels `downloadFailed` of the common labels and `close` of the assessment
  labels are gone.
- Removing a receipt, posting a proposal of the closing and closing a fiscal year are sent from their question, which
  shows a spinner and stays open while the api refuses.
- The dialogs of a notice of the tax office, of the disclosure, of the E-Bilanz and of the guide to filling in forms by
  hand have the heading and the close button of `ui-dialog` instead of their own. The labels `close` of the
  disclosure, of the guide and of the common texts of the E-Bilanz are gone, and so is `loading` of the guide: it
  loads before its dialog opens, with a spinner in its button, headed by the title of the guide. An obligation action
  of your own that showed its own heading moves it to the new `heading` of `AnnualStatementObligationAction`, and
  its close button to `closeButton: true` of its `options`.
- The actions of an expense, downloading its receipt, recording a draft and correcting a recorded one, are in the menu
  of its dialog, which a click on its row opens, instead of buttons in the rows; a draft keeps the icon that deletes
  it in its row. The button of a fiscal year that changes it, and the one that deletes it, are icons. With `canManage`, the rows are selectable,
  and the menu "With selected" above the table records or deletes the selected drafts after one question, with the
  new expense labels `recordSelectedTitle`, `recordSelectedParagraph`, `deleteSelected`, `deleteSelectedTitle` and
  `deleteSelectedParagraph`. The account mappings of the E-Bilanz delete the selected ones the same way.
- `FiscalYearEditDialogData` has the required `isFollowed`: whether another fiscal year follows the one the dialog
  changes, whose end then stays.
- `BookkeepingPosting` can be a `FixedAssetDetailsModel`, a `BookkeepingSettingsModel`, a `VatReplacementModel`, an
  `InvoiceModel` or the id of an `InputTaxObjectModel` as well: recording, correcting and disposing of a fixed asset,
  choosing the VAT method, saying what an invoice replaces, correcting the VAT of an invoice and changing the list of the
  input tax to correct change `lastPosting`, so the journal and the closing load again.
- `@fortawesome/free-solid-svg-icons` is a peer dependency, for the icons of buttons, which `@service-soft/ui` has as
  well.
- `ngx-annual-statement` knows no permission of an obligation anymore: what the user may do on one is its
  `grantedActions`, which the api of zibri 3.5 answers. `canFulfill`, `canPrepare`, `canTransmit` and `canManageEBilanz`
  are gone, and so are `canFulfillObligations` of provideBookkeepingConfig and `fileEBilanz` and `showEBilanz` of its
  annual statement labels, now `file` and `show` of the common labels of provideEBilanzConfig. An obligation recorded
  by hand is marked as done where the api grants `fulfill` on it.
- The E-Bilanz is no longer filed from the annual statement by itself once provideEBilanzConfig has a baseUrl: register
  its action in the providers of the app, `provideAnnualStatementObligationActions(resolveEBilanzObligationAction)` of
  the new entry `@service-soft/ngx-bookkeeping/e-bilanz-action`, which loads the E-Bilanz only once its dialog opens.
  Its dialog takes what the user may do in it from the `grantedActions` of the obligation. `EBilanzDialogData` is gone:
  it gets an `AnnualStatementObligationDialogData<EBilanzObligationAction>`, which takes the actions of its obligation
  as its type parameter. provideAnnualStatementObligationActions also takes a function that resolves an action in an
  injection context.
- provideAnnualStatementObligationActions answers `EnvironmentProviders`, for the providers of the app or of a route,
  no longer those of a component. At startup, it asks the api for its obligations with actions of their conformance,
  `GET /obligation-kinds` of zibri 3.5 with `obligationKindsRoute`, and in dev mode the app fails to start for each
  without an action; out of dev mode, the ErrorHandler gets it, as it gets an api that couldn't be asked. While one
  still lacks its action, the annual statement says so with `actionMissing` of its labels. `obligationKinds` of the
  paths and `findObligationKinds` of BookkeepingService are new.
- The reversal buttons of `ngx-journal` only show with `canPost`: set it, or `canPostEntries` of the config, where the
  user may post.
- The protected `hasNoFiscalYears` of `BookkeepingViewDirective` is `hasFiscalYears`, undefined until the fiscal years
  loaded.
- `ngx-fiscal-years` lists the fiscal years with their days and whether they are closed, adds one in a dialog and
  changes an open one in another, with `canManage`. What a fiscal year
  holds for its statements, its posting rules and its closing are no longer the same page: the table of the annual
  statements `ngx-annual-statements` of `@service-soft/ngx-bookkeeping/annual-statements` links to the page of one
  `ngx-annual-statement` of `@service-soft/ngx-bookkeeping/annual-statement`, with its details, closing, reopening and
  export, so route to all three, with `provideFiscalYearFilingResolver` where the page shows. Adding a fiscal year,
  changing an open one and starting its annual statement only show with their `canManage`: set it, or
  `canManageFiscalYears` of the config, where the user may manage the books. `ngx-annual-statements` loads the
  obligations of every closed fiscal year in one request, `GET /obligations` of zibri 3.5 (`findObligations` of
  `BookkeepingService`): turn on `obligationsRoute` of the `BookkeepingController` of the api.
- `ngx-annual-statements` lists only the fiscal years whose annual statement was started, `annualStatementStartedAt` of
  zibri 3.5, and the closed ones. The others are started from its select, `POST /fiscal-years/:id/annual-statement`
  (`startAnnualStatement` of `BookkeepingService`, the path `annualStatementStart`), which needs
  `annualStatementStartRoute` of the `BookkeepingController`: turn it on. The label `create` of `annualStatement` is a
  string now, as the select names the fiscal year, and `none` says that no annual statement was started.
- `ngx-annual-statement` shows the details and the posting rules of the fiscal year read-only, and its `canManage` is
  removed: change them in `ngx-fiscal-years`.
- `ngx-fiscal-year-drafts` of `@service-soft/ngx-bookkeeping/annual-statement` lists the expenses and invoices dated
  inside an open fiscal year that are drafts still, which an api with `refuseClosingWithDrafts` of zibri 3.5 doesn't
  close it with: put it into the template of `ngxAnnualStatementChecks`, with `expenseLink` and `invoiceLink` saying
  where a draft is recorded or issued. It reads `GET /fiscal-years/:id/drafts` (`findDrafts` of `BookkeepingService`,
  the path `drafts`), which the api answers with `fiscalYearDraftsRoute` of its `BookkeepingController`.
- `ngx-annual-statement` shows the fiscal year of its required `fiscalYearId`, like the one of its route
  (`bookkeeping/annual-statements/:fiscalYearId` with `withComponentInputBinding()`), without a select of the fiscal
  year or a button that adds one: give it the id, and link to it from `ngx-annual-statements`, which has both.
- `ngx-journal` has no select of the fiscal year anymore: it filters by the period alone, `GET /entries?from&until`
  without `fiscalYearId`, the fiscal year of today at first, or the calendar year of today while no fiscal year holds
  it, and every entry while the period is empty. The period isn't bound to the days of a fiscal year, the "New entry"
  button shows also while the books have no fiscal year, and the journal no longer says that they have none. Its hint
  is the new label `periodHint` of `journal`, as the one of `common` still says what the ledger does.
- The protected `fiscalYearId` of `BookkeepingViewDirective`, the fiscal year chosen in the select of a view, is
  `selectedFiscalYearId`.
- `@angular/router` is a peer dependency, which the links of the annual statements need: install it.
- `ngx-e-bilanz` is no page of its own anymore: it shows the closed fiscal year of the required `closedFiscalYearId`,
  without a select of the fiscal year or a note while none is closed, and the annual statement opens it in a dialog
  from the obligation to file it. Remove its route, or pass the fiscal year.
- The labels `fiscalYears`, `status`, `open`, `closedOn` and `fiscalYear` of `fiscalYears`, and `noClosedFiscalYears` of
  the common labels of the E-Bilanz, are removed with the views that showed them, and `closing` of `fiscalYears` with
  the heading of the closing, which the step of the annual statement heads.
- `recordManualFiling` of the `EBilanzService` takes the day the E-Bilanz was filed, sent as the part `filedAt`, which
  needs zibri 3.5. The dialog of a filing by hand asks for it, without a default and at most today, and the E-Bilanz
  says it was filed by hand on that day, with the label `manuallyFiledOnSummary`, and the labels `filedOn` and
  `filedOnHint` of filing it.
- `ngx-e-bilanz` has no tabs and no button that prepares it anymore. Its three steps are the details, the review and
  sending or filing it by hand, with the records below them, the account mappings below the details and the ELSTER
  certificate below the last step. The details stay editable after it is prepared, the review previews them by itself
  whenever they or the books change, and sending it as a test, downloading it or marking it as filed by hand prepares
  it first, where the latest preparation isn't what the details and the books state. Its labels follow: `filing`,
  `prepareStep` and `testStep` of the common labels are gone, `detailsStep` and `detailsMissing` are new;
  `revisionStatusMissing`, `preview`, `accountingStandardMissing`, `prepare`, `previewed`, `previewMissing` and
  `preparedAnnouncement` of the preparation labels are gone; `skipTestText` of the filing labels is gone, and
  `previewPending` of the review labels is new. Texts that said to preview or prepare it say what happens by itself
  now.
- A filed E-Bilanz only asks what a correction corrects once the details or the books differ from what was filed.
- The dialog that adds a fiscal year loads what the api proposes, `POST /fiscal-years/proposal` of zibri 3.5, which
  needs `fiscalYearProposalRoute` of the `BookkeepingController`: turn it on. It takes no data anymore, and
  `FiscalYearCreationDialogData` and the label `nextEndHint` of `fiscalYears` are removed, as the end is prefilled.
  `resolveFiscalYearProposal` of the `BookkeepingService` posts what the user entered,
  `BookkeepingFiscalYearProposalInputModel`, and the path `fiscalYearProposal` is a POST route.
- The dialog that changes a fiscal year loads what the api requires of it, `POST /fiscal-years/:id/requirements` of
  zibri 3.5, which needs `fiscalYearRequirementsRoute` of the `BookkeepingController`: turn it on.
- The closing step of `ngx-annual-statement` closes an open fiscal year with the button of the stepper, "Close fiscal
  year", its `submitLabel` of `ui-step` of `@service-soft/ui` 22.5.1, and goes on to the obligations, or finishes
  without any; it stays at the step while the user cancels or the api refuses it. `ngx-fiscal-year-closing` has no form
  and button of its own anymore: its public `close()` closes the year and says whether it did, called by the form
  around it, whose button submits it with the result account required.
- The step of the obligations of `ngx-annual-statement` shows for an open fiscal year as well, with what it will ask
  once closed, read-only, with the label `expectedObligations` of `annualStatement`, and its button `toClosing` leads
  back to the closing. They are loaded with `GET /fiscal-years/:id/obligations?expected=true` of zibri 3.5, the new
  `expected` of `resolveObligations` of the `BookkeepingService`; an api that can't tell them shows the step once the
  year is closed, as before.
- The dialog that adds a fiscal year shows the note below the balance sheet always, prefilled as the api of zibri 3.5
  proposes it, the one of the year before, else the usual note of a micro corporation. Its hint `balanceSheetNoteHint`
  says to check it.
- The result account of the closing is prefilled with the one the api proposes,
  `GET /fiscal-years/:id/closing-result-account` of
  zibri 3.5 (`resolveClosingResultAccount` of the `BookkeepingService`, the path `closingResultAccount`), which needs
  `closingResultAccountRoute` of the `BookkeepingController`: turn it on. Without it, the select starts empty.
- What the conformances of the api ask of a fiscal year shows from the forms the api sends, `conformanceForms` of
  `POST /fiscal-years/proposal` and `POST /fiscal-years/:id/requirements` of zibri 3.5, which
  `@service-soft/ngx-entity` renders, a new peer dependency with `@service-soft/entity-form-definitions`: add
  `@import "@service-soft/ngx-entity";` to your stylesheet. Their values go into `conformanceValues` of the fiscal year,
  like `{ 'hgb-corporation': { averageEmployees: 2.5 } }`, and their accounts into `conformanceAccounts` of the posting
  rules, like the legal reserve of a UG. The fields of 3.4, `averageEmployees`, `founded`, `previousSizeClass`,
  `legalReserveAccountId` and `reserveAllocationAccountId`, are no longer sent; zibri-contract 3.5 is required.
  - `sizeClasses` of provideBookkeepingConfig is removed, and so are the labels `averageEmployees`,
    `averageEmployeesHint`, `before`, `beforeHint`, `founded`, `legalReserveAccount` and `reserveAllocationAccount` of
    `fiscalYears`: the api names them in the language of the request.
  - `ngx-fiscal-year-details` has no `isFirst` anymore, nor `FiscalYearEditDialogData` and the rows of
    `ngx-fiscal-years`: the api asks for what the company was before only of the first fiscal year. It and
    `ngx-fiscal-year-posting-rules` show them read-only and take the forms in `forms`, without which the values show
    by their keys.
  - `FiscalYearRequirementUtilities` reads `paths` of a requirement in place of `fields`: `resolveRequired` takes a path
    like `conformanceValues.hgb-corporation.averageEmployees`, `findUnmet` takes the fiscal year itself, and
    `resolveValues`, `resolveOneRequired` and `FiscalYearRequirementValues` are removed.
  - `ngx-annual-statement` loads `POST /fiscal-years/:id/requirements` for the fiscal year that shows, to name its
    values: turn on `fiscalYearRequirementsRoute` of the `BookkeepingController`.
- `ngx-expenses` is an `ngx-entity-table` of ngx-entity, with the form of the new `Expense` entity in its dialogs:
  - `ngx-expense-form`, `ExpenseDialogComponent` and `ExpenseDialogData` are removed. Show the expenses your own
    way with `ExpenseService` and the components of ngx-entity instead.
  - The search is replaced by filters of the supplier and document number columns, which find the expenses whose name
    and number contain their texts, both at once: `GET /expenses?documentNumber&supplierName` of zibri 3.5.
  - A refusal of the api, like recording a draft of a closed fiscal year, goes to the `ErrorHandler` of the app, like
    every error of ngx-entity; the problems of values it refused show at their fields. The list no longer says what
    happened after saving, recording, correcting or deleting.
  - The labels `search`, `searchHint`, `pages`, `edit`, `editOf`, `delete`, `deleteOf`, `created`, `updated`,
    `deleted`, `recordedExpense`, `corrected`, `newTitle`, `correctTitle`, `save` and `saveCorrection` of the
    expenses are removed, and `list`, the label of the table, `status`, the heading of its status column, and
    `viewTitle`, the heading of an expense the user only reads, are added. The dialog that corrects an expense is
    headed and submitted by `correct`. `supplierName`, `vatId` and `supplierAddress` label the fields in the box of
    the supplier, "Name", "VAT ID" and "Address" by default.
  - The user enters the items of the document instead of its amounts per VAT rate: rows of ngx-entity, `ExpenseItem`, with
    a description, a VAT rate, and the net or the gross, of which the form works out the other and the VAT. Several may
    have the same rate, and each may be posted on an account of its own. The net, the VAT of each rate and the gross show
    below them. `totals` of `Expense` are worked out of them, and only show for a document that states a different VAT.
    The labels `addTotal`, `rateTwice`, `totalOf`, `removeTotal` and `removeTotalOf` of the expenses are removed, and
    `items`, `itemsHint`, `itemDescription`, `itemAccountHint`, `addItem`, `gross`, `accountsDiffer`, `taxDiffers`,
    `taxOf` and `taxOff` are added.
- `ngx-fiscal-years` is an `ngx-entity-table` of ngx-entity, which reads them with the new `FiscalYearService`:
  - It no longer extends `BookkeepingViewDirective`, so it loads the fiscal years once.
  - A refusal of the api to delete a fiscal year, and a failure to load them, go to the `ErrorHandler` of the app,
    like every error of ngx-entity. It no longer says what happened after adding, changing or deleting one: the table
    loads them again.
  - The labels `added`, `saved`, `deleted` and `delete` of the fiscal years are removed; the delete button is the one
    of ngx-entity.
- The account mappings of the E-Bilanz are an `ngx-entity-table`, which reads them with the new
  `EBilanzAccountMappingService`:
  - An account is mapped, also one a finding names, and a mapping changed in a dialog instead of the form below the
    table, and deleted after asking, which it didn't before.
  - A refusal of the api goes to the `ErrorHandler` of the app, like every error of ngx-entity, and a failure to load
    them shows in the table.
  - The labels `loadingFailed`, `edit`, `remove`, `removeOf`, `save`, `mapped` and `removed` of the account
    mappings are removed. `deleteTitle` asks before a mapping is deleted, `editOf` heads the dialog that edits one,
    and `mapAccountTitle` names the button that maps an account and heads its dialog.
- The entry form is an entity of ngx-entity, which the journal opens in its create dialog:
  - `ngx-journal-entry-form` is removed. `@service-soft/ngx-bookkeeping/journal-entry-form` exports `JournalEntry`,
    whose lines are rows of ngx-entity, `JournalEntryLine`, two at least, with the sums below them, and
    `JournalEntryService`, which posts it; open it with `EntityDialogService.create` of ngx-entity for a form of
    your own.
  - An unbalanced entry is refused by the `@ValidateCustom` rule of `JournalEntry`, which the form shows below its
    fields, instead of an error at the button that adds a line.
  - "Post this entry?" takes the title, the paragraphs and the color of `postEntryConfirmDialogData`; its button is
    `post` of the entry form labels, and its cancel button the one of ngx-entity.
  - A refusal of the api goes to the `ErrorHandler` of the app while the dialog stays open.
  - A line is refused by the rule of `JournalEntryLine` without a debit or a credit, or with both, at its debit. Its
    amounts step by the minor unit of the currency of the entry. The labels `line`, `removeLine` and `removeLineOf` of
    the entry form are removed: the rows are named and removed by the texts of ngx-entity.
- Reversing an entry, reopening a fiscal year and marking the E-Bilanz as filed by hand ask for their values in a form
  of ngx-entity, `formAction` of its `EntityActionService`, instead of dialogs of their own, and a refusal of the api
  goes to the `ErrorHandler` of the app while the form stays open. Whether a fiscal year is filed loads before its
  form opens, with a spinner in the button that reopens it, and a filed one still says so in a warning above the
  form.
- Sending the E-Bilanz is a vertical `ui-stepper` without forms in the part of the last step that sends it: the ELSTER
  certificate, sending it as a test, and sending it for real, named `certificate` of the certificate, `testStep` and
  `transmissionStep` of the filing. The state moves it on: the certificate is done once it is uploaded, the test once
  a test of the content the details hold was accepted, so a change of the details or the books makes the test the step
  to do again. Only the step to do shows, the user may go back to a done one by its name, like to replace the
  certificate. The test says `testOutdated` once the details or the books changed since the latest test, and
  `testRefusedOn` when the test of this content was refused. `testText` is the text of the test step and says that a
  change needs a new test, the new `transmissionText` the one of sending it for real. The labels
  `certificateMissing` and `untestedReason` of the filing are removed: the steps say what is to do first.
- The ELSTER certificate shows in its step instead of below the steps, in a form of ngx-entity,
  `EBilanzCertificateUpload`, which takes a `.pfx` or `.p12` file also when the browser names its type differently.
  Its file field shows the uploaded certificate, `certificateFile` of the settings of zibri 3.5, or that none is
  uploaded, and its PIN field shows dots in place of the PIN, which is never shown again. The button `upload`
  uploads a newly chosen file, which replaces the uploaded one by the remove button of the field, with its PIN;
  nothing is sent before. A PIN alone corrects the one of the uploaded certificate, by the new label `savePin`:
  `updateCertificate` of the `EBilanzService` takes no certificate for it. A PIN that doesn't open the certificate,
  which zibri 3.5 refuses, shows at its field. Once either is saved, sending goes on to the step to do, also from the
  certificate the user went back to; the labels `uploaded` and `uploadedAt` of the certificate are removed, the step
  to do says that it worked. Replacing one asks first, with `replaceTitle`, `replaceText` and `replace`, that the old
  one can't be restored: the label `cancel` of the certificate is removed.
  A user without `canManage` reads whether one is uploaded, by the new input `configured` of
  `ngx-e-bilanz-certificate`, with the new labels `isUploaded` and `uploadedByManager`, who uploads it. Its input
  `headingLevel` is removed, the name of its step is its heading. `filingText` of the filing no longer says that
  nothing is sent by itself.
- Without a transmitter, by `transmitterRegistered` of the E-Bilanz of zibri 3.5, the last step shows `noTransmitter`
  of the filing in a warning in place of the part that sends it, beside filing by hand, and no `filingText`: sending,
  its texts and the certificate are no use without one.
- `FiscalYearFormUtilities.resolvePostingRulesClass` takes the `EntityDefinitionsConfig` of the app, which you inject
  with `ENTITY_DEFINITIONS_CONFIG`, as its third argument.

### Features
- `@service-soft/ngx-bookkeeping/vat-method`: when the books owe the VAT, by invoices or by payments, or that the company
  charges none, each from its first day on. With `canManage`, a dialog changes it, and shows the VAT of each month by it
  before it is saved. It offers the changes the company needs to make or may make, with the text for the tax office, and
  asks which payments of the first day came in before the limit was exceeded, where the books don't say so. It
  needs `vatRoutes` of the bookkeeping controller of zibri 3.5, like the open questions.
- `@service-soft/ngx-bookkeeping/vat-questions`: what the api needs to know before the VAT of each month is complete, like
  the day a receipt was received, each answered right there. What an entry means for the VAT is taken from its lines, unless they
  leave it open. VAT on an account the posting rules don't name, and an invoice paid without its payment in the books, show with what
  settles them in the books. An invoice that states its VAT wrongly is cancelled and issued again from its question, with
  the same total or the VAT on top. The texts are `vatInvoiceCorrection` of the labels.
- `@service-soft/ngx-bookkeeping/input-tax-objects`: what the company bought before it changed whether it charges VAT, with
  what is corrected of its input tax each year. With `canManage`, the user adds to it and says when something was sold,
  used up or given away. It needs an `InputTaxObjectsController` of zibri 3.5. The texts are `inputTaxObjects` of the labels.
- `@service-soft/ngx-bookkeeping/period-obligations`: what the conformances ask of a part of a fiscal year, like the advance
  return of the VAT of a month, of every fiscal year. What is due shows first, then what comes next, and what is done is
  folded. The annual statement folds them below the others. The texts are `obligations` of the labels.
- An obligation shows its `title` and the `amount` to pay or to get back of zibri 3.5, and is marked as done with the amount
  filed. One whose deadline has passed is marked as overdue.
- `BookkeepingService` has `resolveVatMethodPreview`, `updateVatMethod`, `findVatQuestions`, `answerVatQuestion`,
  `answerExpenseVat`, `resolveVatPurchaseQuestion`, `answerVatReplacement`, `findVatMethodOffers`,
  `resolveVatInvoiceCorrectionPreview`, `correctInvoiceVat`, `findInputTaxObjects`, `resolveInputTaxObjectProposal`,
  `createInputTaxObject`, `updateInputTaxObject` and `deleteInputTaxObject`. The texts are `vat` of the labels.
- The form of an expense asks why an item without VAT has none, and what the VAT is that a supplier from abroad states, where
  zibri 3.5 needs it: a select of the answers of the api for the country of the supplier and the VAT rate, with the VAT rate
  the company owes itself. It starts with the answer of the last expense of the same supplier, or of the item above, and
  shows below the total the VAT the company owes, and import VAT it deducts. The open questions ask it for an expense that is
  recorded already. The new labels of `expenses` are `vatReason`, `vatReasonCountryHint`, `owedTaxOf` and
  `deductedTaxOf`.
- The form of an expense and the open questions ask whether something of a long period was supplied all the time or finished
  at the end, where the api needs it to know when the VAT is owed. The new labels of `common` are `continuity`,
  `continuityHint`, `continuous` and `finished`.
- The supplier of an expense has its country, the `countryId` of `ExpenseSupplier`, which the form fills in from the VAT ID
  and keeps with the expense like the name and the address. The new labels are `supplierCountry` and
  `supplierCountryHint` of `expenses`. `BookkeepingCountryUtilities` of `@service-soft/ngx-bookkeeping/api` has the countries
  as options, their names, and the country of a VAT ID, for the form of a supplier of your app.
- The form of an expense asks for the currency of the document, the one of the books at first. For another one, it shows the rate
  the api converts the expense at and about what its total is in the currency of the books, and asks for a rate only where none is
  published. A recorded expense shows the rates it was posted at, and the table its total in its own currency. It needs
  `exchangeRateRoute` of the `BookkeepingController` of zibri 3.5, which `resolveExchangeRate` of the `BookkeepingService` asks at
  the new path `exchangeRate`. The new labels of `expenses` are `currency`, `currencyHint`, `exchangeRate`, `exchangeRateOn`,
  `exchangeRateByHand`, `exchangeRateEntered`, `exchangeRateEnteredHint`, `exchangeRateOfVat`, `totalConverted` and
  `totalConvertedAbout`. `BookkeepingCurrencyUtilities` of `@service-soft/ngx-bookkeeping/api` has the currencies as options.
- A line separates the items of an expense and the VAT records of an entry.
- The form of an entry says what its lines mean for the VAT, in books with a VAT method, like "19 % VAT on €1,000.00:
  €190.00. Counts in March 2026.", and what is wrong with lines that leave it open, with a button that corrects them where
  only one way is right, like splitting 19 % VAT off the revenue. For what the lines don't say, the user describes it as
  `vatRecords` of `JournalEntry`. The journal opens it so; an app that opens the form itself gives it `vatBooks`, which
  `resolveVatBooks` of `JournalEntryService` loads.
- The form of an entry reads VAT the company owes itself, its input tax and import VAT from the accounts of
  `GET /vat-purchase-accounts`, `findVatPurchaseAccounts` of the `BookkeepingService`. It asks what was bought where an
  account holds several kinds of purchases, and requires the day the work was done, which decides the month. The credit
  note of a supplier abroad is entered the same way.
- The form of an entry asks what the VAT of something bought is that it pays or owes without booking the VAT, by the
  accounts of `GET /vat-payment-accounts`, `findVatPaymentAccounts` of the `BookkeepingService`. An answer whose purchase
  needs an expense keeps the entry from being posted. The new labels of `vat` are `purchaseQuestion`,
  `purchaseNeedsExpense` and `postedPurchaseNeedsExpense`. Balances from before the books aren't asked, which
  `openingBalances` of the answer tells.
- It asks the same of something sold on an account the posting rules name for no VAT rate, such as a machine sold used: that
  VAT applies needs a line for it, and that it is exempt or that nothing was sold is posted with the entry. The new labels
  of `vat` are `saleNeedsVat`, `postedSaleNeedsVat` and `saleWithoutVat`.
- What is sold without VAT to a customer abroad, or to one who owes the VAT, is told apart by its kind. A revenue account of
  the posting rules can be only for one kind, `saleKind`, by which the form of an entry reads what was sold. The user
  describes it where the account leaves it open. The open questions ask what was sold with each item of an invoice that
  doesn't say it, and correcting an invoice offers the kinds for its customer. `BookkeepingService` has
  `findVatUnchargedKinds`, `resolveVatSaleQuestion` and `answerVatSale`, at the new paths `vatUnchargedKinds`,
  `vatSaleQuestion` and `vatSaleAnswer`. The new labels are `saleKind`, `readings.uncharged` and the case `UNCHARGED` of
  `recordCases` of `vat`, and `saleKind` and `saleKindHint` of `fiscalYears`.
- The open questions take why a customer abroad is a business although its VAT ID isn't valid by the official check of zibri
  3.5. `BookkeepingService` has `explainVatNumber`, at the new paths `vatNumberChecks` and `vatNumberExplanation`. The new
  labels of `vat` are `vatNumberExplanation` and `vatNumberExplanationHint`.
- The form of an entry takes the VAT ID of a customer abroad, which goods need and a service may lack. The open questions
  take one the customer tells later, of an invoice or an entry. `BookkeepingService` has `answerInvoiceVatNumber` and
  `answerEntryVatNumber`, at the new path `vatNumber`. The new labels of `vat` are `customerVatNumber`,
  `customerVatNumberNeeded` and `customerVatNumberOpen`.
- The form of an entry offers what a return states apart of something exempt from VAT, like the rent of a building, and of
  something with VAT that the user describes. `BookkeepingService` has `findVatStatedKinds`, at the new path
  `vatStatedKinds`. The new label of `vat` is `statedKindHint`.
- A VAT record the user describes chooses from the accounts that fit its kind, its rate and when it counts, by
  `vatAccounts` of `JournalEntry`, and says when the posting rules name none, the new label `vatAccountMissing` of `vat`.
  In books that started to charge VAT, it has a checkbox for money received before that, the label `receivedUntaxed`.
- The form of an expense offers the suppliers of your app to choose from, with `resolveSuppliers` of the config, and with
  `addSupplier` a last entry of their list that adds one. An e-invoice chooses its seller by its VAT ID or name. The expense keeps a copy of
  the supplier, which the user changes where the document states others. With `supplierId` and `supplier` of `ngx-expenses`
  the form names the supplier instead of asking for it. The new labels of `expenses` are `addSupplier`,
  `supplierUnknown` and `supplierDiffers`.
- The form of an expense asks for `receivedOn`, the day its document was received, in books with a VAT method when the
  document is of another month, as its VAT is deducted then.
- The posting rules take `outputTaxNotDueAccounts`, `inputTaxNotDueAccounts` and `vatSettlementAccountIds` of zibri 3.5, the
  accounts VAT waits on and is settled on, with new labels in `fiscalYears`.
- `@service-soft/ngx-bookkeeping/vat-sale`: `VatSaleFieldComponent`, a field for the VAT of an item of the invoices of
  your app. It asks what was sold, starts with the likely answer for the customer, and takes the VAT from it.
  `BookkeepingService` has `findVatItemQuestion` for it.
- `@service-soft/ngx-bookkeeping/vat-number`: `VatNumberFieldComponent`, a field for the VAT ID of a customer of your app,
  which is checked once the user entered it. `BookkeepingService` has `resolveVatNumberCheck` for it. The new labels of
  `vat` are `vatNumberValid`, `vatNumberOpen` and `vatNumberExplained`.
- `@service-soft/ngx-bookkeeping/invoice-replacement`: `InvoiceReplacement`, a form that asks which cancelled invoices a
  draft replaces before it is issued, and `InvoiceReplacementUtilities`.
- `findPostingRuleSets` of `BookkeepingService` answers the rule sets of every fiscal year without a `fiscalYearId`.
- The form of an entry takes when what it books was done, `performanceStart` and `performanceEnd` of `NewJournalEntry`
  of zibri 3.5, with the new common labels `performanceStart`, `performanceStartHint`, `performanceEnd`,
  `performanceEndHint` and `performanceEndInvalid`. `BookkeepingPerformanceUtilities` turns both days of a form into
  those of the api and back, and `accrualReleaseEntry` of a closing answers its dates as `Date`.
- A value a conformance asks of a fiscal year that names a journal entry, with the component
  `ZIBRI_BOOKKEEPING_JOURNAL_ENTRY_FIELD` of zibri, is a searchable select of the entries of the fiscal year the
  dialog changes, by their number, posting day and text. `provideBookkeepingEntityDefinitions` of
  `@service-soft/ngx-bookkeeping/fiscal-years` gives it, in the providers of the app. The details of a fiscal year,
  `ngx-fiscal-year-details`, show the entry by the same text, also inside the rows of a list, and the dialog that adds a
  fiscal year leaves such a value out, as a new year has no entries: it neither shows, sends nor requires it. With
  `everyFiscalYear` in the `data` of its property, a `ZibriBookkeepingJournalEntryFieldData`, it offers the entries of
  every fiscal year, the latest first, and the dialog that adds a fiscal year keeps it.
- `resolveEntry` of the `BookkeepingService` loads one entry of the journal by its id.
- A value a conformance asks of a fiscal year that names an account, with the component `ZIBRI_BOOKKEEPING_ACCOUNT_FIELD`
  of zibri, like the account of a provision, is a searchable select of the open accounts, by their number and name, and
  only of those of the `statementPositions` its `data` names. `provideBookkeepingEntityDefinitions` gives it as well, and
  the details of a fiscal year show the account by the same text.
- The details of a fiscal year show a value of a conformance that is a list of objects, like the claims the
  shareholders waived of the corporate income tax, with an item for each value of each row, like
  `Claims the shareholders waived · 1 · Worth of the claim`, and an object with one for each of its values, instead of
  its JSON.
- `ngx-bookkeeping-overview` of the new entry `@service-soft/ngx-bookkeeping/overview`, for a dashboard: the revenue,
  the expenses and the result of a fiscal year, the result of the month of today, and the revenue and the expenses of
  each month as a `ui-bar-chart`. `resolveMonthlyResults` of BookkeepingService loads them from
  `GET /reports/monthly-results` of zibri 3.5, `monthlyResults` of the paths names it, and `overview` of the labels
  has its texts.
- `resolveEntriesUrl` of BookkeepingService, the baseUrl of `JournalEntryService`.
- `resolveCurrencyFractionDigits` and `resolveMinorUnit` of `BookkeepingAmountUtilities`: the decimals of a currency,
  like 2 for EUR, and its smallest amount, like 0.01, which the amounts of a form step by.
- `resolveAccounts` of the `BookkeepingService` shares the load that runs, so the rows of an entry load the accounts
  once.
- The accounts of the journal, the ledger, an expense, a line of an entry and the posting rules are chosen in a
  searchable select, and the accounts of a conformance in a searchable multi select, instead of an autocomplete and
  chips.
- The journal offers the document of what posted an entry for download, first in its row of receipts: the receipt of
  an expense, named like "Expense EO-2026-04" (`expenseDocument` of the journal labels). The new
  `BookkeepingSourceDocumentService` resolves them, `resolveDocuments` for the entries of a page. An app whose api posts
  entries from other sources, like invoices or matches of bank transactions, extends it and adds their documents to
  those of `super.resolveDocuments`. `resolveExpense` of the `BookkeepingService` loads an expense, and
  `resolveSourceDocumentFile` downloads such a document.
- `ngx-annual-statement` records a notice of the tax office for an obligation with the form of a notice, `assessment`,
  like the tax returns of `kstg` and `gewstg` of zibri 3.5, where the api grants `assess` on it: its button opens a
  dialog with the day of the notice and the fields of the form of the api, which lists the notices recorded before that
  changed the books. `recordObligationAssessment` of BookkeepingService, `assessments` of the paths and the texts
  `assessment` of provideBookkeepingConfig.
- The dialog of a notice of the tax office names what the notices recorded assess where that tells those of one day apart,
  like the municipalities whose trade tax they assess, and deletes one of them by its `number`.
- The dialog of a notice of the tax office keeps the documents of the notices, like their pdfs or scans, while the api
  lists `assessmentDocuments` of the obligation, as zibri 3.5 does once `BookkeepingAssessmentDocument` is declared: it
  uploads one for the day of the notice and downloads those uploaded. `createAssessmentDocument` and
  `resolveAssessmentDocumentFile` of BookkeepingService, `assessmentDocuments` and `assessmentDocumentFile` of the paths,
  and `documentsHeading`, `noDocuments`, `documentFile`, `documentHint`, `upload`, `uploaded` and `documentOf` of the
  texts `assessment`.
- `ngx-journal` lists the receipts of each entry while the api answers them in `receipts`, as zibri 3.5 does once
  `JournalEntryReceiptLink` is declared, like the notice of the tax office a payment of a tax pays: each downloads, and
  with `canPost` a receipt is added to an entry from the picker of the file, also to one of a closed fiscal year, and
  removed again after a question, `removeEntryReceiptConfirmDialogData` of provideBookkeepingConfig, unless the fiscal
  year was closed with it. The entry of goods sold abroad has a button for the proof that they arrived or left while it
  has none, and each of its receipts says whether it is that proof, with `linkEntryReceipt` of BookkeepingService and
  `addDeliveryProof`, `deliveryProof`, `markDeliveryProof`, `unmarkDeliveryProof` and what screen readers read of them of
  the texts `journal`. `createEntryReceipt`,
  `removeEntryReceipt` and `resolveBookkeepingReceiptFile` of BookkeepingService, `entryReceipts` of the paths, and
  `receipts`, `addReceipt`, `addReceiptTo`, `removeReceipt`, `removeReceiptOf`, `receiptAdded` and `receiptRemoved` of
  the texts `journal`.
- `ngx-bookkeeping-warnings`, of the new entry `@service-soft/ngx-bookkeeping/warnings`, shows what the
  conformances of the fiscal year the current day falls in warn of, like the revenue of a small business nearing its
  limit, `GET /warnings` of zibri 3.5, wherever the app puts it. `findWarnings` of BookkeepingService, `warnings` of
  the paths and the texts `warnings` of provideBookkeepingConfig.
- The posting rules show a list of accounts a conformance asks for, an array in its form like the expenses that are not
  deductible of the corporate income tax of zibri 3.5, as a searchable multi select, and list them in one item while
  read-only. A list of rows naming an account in `accountId`, like the pension commitment each account pays, shows as
  rows with a select of the account, `row` of `ConformanceAccountField`.
- The disclosure of the annual accounts to the company register has an action, `resolveHgbDisclosureObligationAction` of
  the new entry `@service-soft/ngx-bookkeeping/hgb-disclosure-action`: its dialog downloads the balance sheet a micro
  GmbH or UG deposits, as the XML of the company register, links to the Publikations-Plattform, and marks the
  disclosure as done, which a deposit allows once it was downloaded. Its texts are `hgbDisclosure` of the labels of
  provideBookkeepingConfig. `resolveObligationDocument` of BookkeepingService and `document` of the paths download the
  document of an obligation, `GET …/obligations/:conformance/:name/document` of zibri 3.5. An obligation with
  `documentForms` the app registers no action for says that it can't be done here.
- An obligation whose forms are filled in by hand, `fillIn` of zibri 3.5 like the tax returns of a corporation, has
  "Fill in" in the annual statement beside marking it as done, without registering anything. Its dialog shows the
  warning of the api, each form with its fields by line and Kennzahl, a value whose line the api doesn't know as "Line
  unknown", the value to enter with a button that copies it,
  and the values to compare at the end. Its texts are the new `fillIn` of the labels of provideBookkeepingConfig, and
  `resolveObligationFillIn` of BookkeepingService and `fillIn` of the paths load a guide, `GET
  …/obligations/:conformance/:name/fill-in`.
- An obligation the api writes as a file, `exporters` of zibri 3.5 like the return of the VAT of a month, has a button
  for each format, in the annual statement and in `ngx-bookkeeping-period-obligations`, which downloads it to be filed
  with another program. `resolveObligationExport` of BookkeepingService, `obligationExport` of the paths and `exportAs`
  of the labels `obligations` are new.
- The purchases of self-billed invoices of the posting rules have an info button beside their legend, whose tip
  explains what a self-billed invoice is and when to leave them empty, the new label `purchaseAccountsHint` of
  `fiscalYears`.
- `ngx-fiscal-years` deletes the latest fiscal year while nothing is in it, no entry and never closed, like one added
  with the wrong end, with `canManage`. It asks first, `deleteFiscalYearConfirmDialogData` of the config, and shows a
  refusal of the api above the table. It sends `DELETE /fiscal-years/:id` of zibri 3.5 (`deleteFiscalYear` of
  `BookkeepingService`), which needs `fiscalYearDeletionRoute` of the `BookkeepingController`: turn it on. The labels
  `delete` and `deleted` of `fiscalYears` say the button and what the view says once it is deleted.
- `ngx-annual-statements` of `@service-soft/ngx-bookkeeping/annual-statements`, the table of the annual statements
  started and the closed fiscal years, the latest first, with their days, how far their annual statement is (open,
  closed while an obligation is open, done) and the deadline of their next open obligation, which it loads for every
  closed fiscal year at once. Each links to its annual statement by the required `fiscalYearLink`, which resolves a
  `BookkeepingLink` as `routerLink` takes it. With `canManage`, a select offers the open fiscal years whose annual
  statement isn't started, the earliest that ended chosen, and "Create annual statement" starts and opens the one
  chosen. `AnnualStatementRowView`, and the labels `list`, `status`, `phaseOpen`, `phaseClosed`, `phaseDone`,
  `nextDeadline`, `create` and `none` of `annualStatement`.
- `ngx-fiscal-years` of `@service-soft/ngx-bookkeeping/fiscal-years`, the table of the fiscal years, the latest first.
  With `canManage`, "Add a fiscal year" adds one in a dialog, also the first while the books have none, and "Edit"
  changes an open one in `FiscalYearEditDialogComponent`: its details and its posting rules, on the tabs `details` and
  `postingRules` of one `ngx-entity-editor` of ngx-entity, saved together. The labels
  `list`, `status`, `open`, `closed`, `edit`, `editTitle`, `save`, `details`, `conformanceValues` and
  `conformanceAccounts` of `fiscalYears`; the groups of the conformances inside are named by `conformances` of the
  config, else by their key. The api's problems with a value, also with a posting rule, show at its field.
- `ngx-annual-statement`, the annual statement of the fiscal year of `fiscalYearId` step by step in a `ui-stepper` that
  opens at the first step not done, also once the id changes: its details; the balance sheet and the income statement
  in tabs; the closing with the export; and the obligations. Headed "Annual statement 2025", with `backLink` a link
  "All annual statements" above the heading, and a note while the books have no fiscal year of the id (labels `back`
  and `notFound`). `canManage`, `canReopen`, `canPrepare`, `canTransmit`, `canManageEBilanz` and `canFulfill` default
  to the configs of the books and of the E-Bilanz, and its labels are `annualStatement` of the config.
- `AnnualStatementPhase`, `BookkeepingLink`, and `findDue` and `resolvePhase` of `BookkeepingFiscalYearUtilities` in
  `@service-soft/ngx-bookkeeping/api`.
- What the app checks before closing goes into the first step with `<ng-template ngxAnnualStatementChecks
  let-fiscalYear>`, `AnnualStatementChecksDirective`, which gets the fiscal year that shows.
- The obligations of a closed fiscal year, every one the conformances of the api ask, by its description, with its
  deadline and whether it is done; the step only shows when there are any, and a closed year opens at it while one is
  open. Those recorded by hand are marked as done on a day and as open again with `canFulfill`, like with
  `bookkeeping.fulfill-obligations`, and its default `canFulfillObligations` of the config, `false`.
  `resolveObligations`, `fulfillObligation` and `revokeObligationFulfillment` of the `BookkeepingService`, and the paths
  `obligations` and `fulfillment`.
- Actions of obligations: `provideAnnualStatementObligationActions` of `@service-soft/ngx-bookkeeping/api` registers an
  `AnnualStatementObligationAction` by the conformance and the name of an obligation, whose button opens its dialog
  with an `AnnualStatementObligationDialogData` in place of marking it, after which the obligations load again.
- The obligation `e-bilanz` of the conformance `e-bilanz` has the action "File", "Show E-Bilanz" once it is done, once
  the app provides `provideEBilanzConfig` with a `baseUrl`: it opens the E-Bilanz in `EBilanzDialogComponent` of
  `@service-soft/ngx-bookkeeping/e-bilanz`, with the permissions of the annual statement, which closes once it is filed.
  Its code only loads once it opens, so books without an E-Bilanz never load it.
- `fixedFiscalYearId` of `ngx-statement`, which shows that fiscal year without a select of its own, and
  `headingLevel`, `showsHeading` and the output `filed` of `ngx-e-bilanz`, which emits once it becomes filed while it
  shows.
- `canPost` of `ngx-journal`, like with `bookkeeping.post`, and its default `canPostEntries` of the config, `false`. With
  it, a "New entry" button opens the entry form in a dialog, which closes once the entry is posted, and the entries
  have their button that reverses them; without it, neither shows.
- The label `title` of the entry form, which heads its dialog.
- `postEntryConfirmDialogData` of the config, the question before the journal posts an entry, and the
  labels `replaceTitle`, `replaceText`, `replace` and `cancel` of the E-Bilanz certificate.
- `supplierId` and `supplier` of `ngx-expenses`, for the expenses of a supplier of the app, like on its page: with
  `supplierId`, the list shows only its expenses, which the api filters by the query `supplierId`, also while
  filtering, and a new expense is saved with it. `supplier` is what a new
  expense starts with, which the user still changes to the one its document names. A draft changed and a correction
  don't send it, so the api keeps the one of the draft and gives the correction the one of the expense it corrects.
  Without them, the expenses are those of every supplier, as before. Needs zibri 3.5.
- `Expense` and `ExpenseSupplier` of `@service-soft/ngx-bookkeeping/expenses`, the entity classes of an expense and its
  supplier, and `ExpenseService`, the `EntityService` that reads and writes them through the `BookkeepingService`, and
  records a draft and corrects a recorded expense with `record` and `correct`. An expense opens to read it without
  `canManage`, as does a recorded one.
- The receipt of an expense shows in its form by the name and size of its file, which zibri 3.5 answers in
  `receiptFile` of the expense.
- `FiscalYear` of `@service-soft/ngx-bookkeeping/fiscal-years`, the entity class of a fiscal year with whether it is
  `deletable`, and `FiscalYearService`, the `EntityService` that reads all of them at once, the latest first, and
  deletes one. `resolveFiscalYearsUrl` of the `BookkeepingService` resolves their url, and
  `BookkeepingFiscalYearUtilities.resolveLabel` takes anything with a `start` and an `end`.
- `EBilanzAccountMapping` of `@service-soft/ngx-bookkeeping/e-bilanz`, the entity class of an account mapping, and
  `EBilanzAccountMappingService`, the `EntityService` that reads all of them at once, by the number of their account,
  and maps an account with the PUT of the api. `resolveAccountMappingsUrl` of the `EBilanzService` resolves their url.
- `BookkeepingAccountUtilities` of `@service-soft/ngx-bookkeeping/api`: `getLabel` names an account by its number and
  its name, and `resolveOptions` offers the open accounts and the one chosen already, as the forms of the expenses and
  the account mappings do.
- `resolveExpenses` of the `BookkeepingService` takes `documentNumber` and `supplierName`, and `resolveExpensesUrl`
  resolves the url of the expenses.
- `assignExpenseSupplier` of the `BookkeepingService`, which assigns an expense, also a recorded one, to a supplier of
  the app or to none with `PUT /expenses/:id/supplier`, and its path `supplier`. zibri 3.5 offers the route once the
  app turns on `expenseSupplierRoute` of its `BookkeepingController`.
- Adding a fiscal year asks for everything it needs in three steps of a `ui-stepper`, each an `ngx-entity-form` with
  the same forms as the dialog that changes one, as the api proposes it for what
  the user entered (`resolveFiscalYearProposal` of the `BookkeepingService`, the path `fiscalYearProposal`), asked
  again after a step that changed it: its period; the conformances of the legal form, shown, and those the year can
  choose, like a small business of § 19 UStG, as checkboxes named by `conformances` of the config, with the average
  number of employees, the note below the balance sheet and what the company was before the first fiscal year only
  where the api requires them; and its posting rules, proposed from the latest fiscal year and the chart of accounts of
  the api, of which only those that apply show, like no output tax of a small business. Everything is sent with
  `POST /fiscal-years` after the last step. New labels `creationSteps`, `periodStep`, `companyStep`,
  `derivedConformances`, `derivedConformancesHint` and `postingRulesProposedText` of `fiscalYears`. A field the api requires on its own is required, one of several is checked before the
  request is sent, with `requirementUnmet` of the labels. What the api says to know before, like that the E-Bilanz of
  the year can't be prepared in the app, shows above. `FiscalYearRequirementUtilities` of
  `@service-soft/ngx-bookkeeping/fiscal-years` resolves what the requirements of the api ask.
- `PostingRules` of `@service-soft/ngx-bookkeeping/fiscal-years`, the entity class of the posting rules of a fiscal
  year for an `ngx-entity-form`: the accounts of the receivables and the payables, chosen in a search, and the rows of
  the revenue and the purchases of self-billed invoices by VAT category and rate (`PostingRuleVatCategory`), the
  output tax, the input tax and the payment differences by rate (`PostingRuleTax`), and the account of each bank
  account (`PostingRuleBankAccount`), each added with `addRuleTo` of the labels. The bank accounts come from the new
  `resolveBankAccounts` of the config, run in the injection context of the form, and don't show without it. The form
  needs `FiscalYearFormService` among the providers of its view, whose `answer` takes the requirements or the
  proposal of the api: what the api needs is required, and only the rules that apply show, like `postingRuleFields`
  of the api. `FiscalYearFormUtilities.resolvePostingRulesClass` adds the accounts the conformances ask for, in a
  group of each conformance, and `resolvePostingRules` turns the values into what the api takes.
- The dialog that changes a fiscal year marks what the api requires of it as required and shows only the posting rules
  that apply to it, as `resolveFiscalYearRequirements` of the `BookkeepingService` answers them, the path
  `fiscalYearRequirements`. While they can't be loaded, every rule shows, with the label `requirementsFailed`.
- The dialog that changes a fiscal year in `ngx-fiscal-years` saves its posting rules after its details, into its
  latest rule set or as its first, and the first step of `ngx-annual-statement` shows them read-only.
  `findPostingRuleSets`, `createPostingRuleSet` and `updatePostingRuleSet` of the `BookkeepingService` send the
  requests, to the path `postingRuleSets`. A refusal of the api shows its problems at their fields, and the dialog
  stays.
- The E-Bilanz of a fiscal year no version of the taxonomy covers, `taxonomyVersion: null` of its state, shows only that
  it can't be prepared here (the label `withoutTaxonomy` of `filing`) and the box that marks it as filed elsewhere,
  without its steps, until it is filed.
- The balance sheet of the E-Bilanz is prefilled with the one the api of zibri 3.5 proposes, `accountingStandardProposal`
  of its state: the one filed for the latest earlier fiscal year, else the Einheitsbilanz. Its hint says where it
  comes from, with the new labels `accountingStandardProposedFrom` and `accountingStandardProposedDefault` of the
  preparation labels. An older api proposes none, and the select starts empty.
- The balance sheet of the E-Bilanz can be the commercial one with its reconciliation to the tax balance sheet,
  `commercial` of `EBilanzAccountingStandard` of zibri 3.5, which the api proposes for books whose tax balance sheet
  states them otherwise, like pension provisions. The select then offers only it, with the new label
  `accountingStandardCommercialHint` of the preparation labels as its hint, and otherwise only the Einheitsbilanz and
  the tax balance sheet, as the api refuses each where the other one fits.
- The statement of changes in fixed assets of a commercial balance sheet switches between the values of the commercial
  balance sheet, the reconciliation values, `differences` of a row of zibri 3.5, and the tax balance sheet values they
  add up to, in tabs, with the new labels `fixedAssetValuesText`, `commercialValues`, `reconciliationValues` and
  `taxValues` of the review labels. Each table names its values in its caption for screen readers, and a finding,
  also chosen again, shows the values of the commercial balance sheet, or the tax balance sheet values for one with
  the code `fixed-asset-tax-value` of zibri 3.5, a value the Überleitungsrechnung changes to below 0, which
  `values` of `EBilanzFindingTarget` names. `BookkeepingAmountUtilities.resolveSum` adds up amounts of the api.
- With the new `fixedAssetsLink` of the config, the statement of changes in fixed assets says that an asset the books
  hold nothing of in the year, such as one depreciated in full before it and still held, is stated only once it is in
  the register of the fixed assets, and links to it, with the new labels `fixedAssetsRegisterText` and
  `toFixedAssets` of the review labels.
- A position of the content of the E-Bilanz shows and hides the positions and accounts below it on its button, shown
  at first while it states an amount other than 0, and a finding shows the row it links to. The findings are an error,
  and going on from the review while it needs something moves the focus to them.
- A position the books don't state shows a dash, which screen readers read as NIL, as it is correct and nothing to
  fix. A position a finding is about, and each position it is summed into, shows in red, outlined and shown at first,
  with the new label `needsChange` of the review labels for screen readers; `nilText` says both.
- The finding of an empty balance sheet, `code` `balance-sheet-empty` of zibri 3.5, links to the journal with the new
  `journalLink` of provideEBilanzConfig, where the books get their balances, with the label `toJournal` of the review
  labels. Without it, the finding links nowhere else. The E-Bilanz dialog closes once a link in it leads to another
  page.
- The account mappings show below the details, not below the review: a finding about an account opens the details.
- The fixed assets, `<ngx-fixed-assets>` of the new entry point `@service-soft/ngx-bookkeeping/fixed-assets`: what each
  cost, has been depreciated and is still worth, its depreciation schedule, and with `canManage` recording, correcting
  and disposing of one. `FixedAsset` is its entity class and `FixedAssetService` its `EntityService`. The
  `BookkeepingService` has the routes of zibri 3.5 below `paths.fixedAssets` of the config, `'fixed-assets'`, with the
  new paths `fixedAssetProposal`, `schedule` and `disposal`. The new config option `canManageFixedAssets` sets the
  default of `canManage`, and the new labels `fixedAssets` are its texts. One that doesn't wear out, like land, art or a
  domain, is recorded without a useful life and shows no schedule, `doesNotWearOut` of `FixedAsset`.
- A fixed asset is written down and up, on a day or with an entry that posted it already, chosen from the entries on its
  account. `FixedAssetValueChange` is the class of the form, the list of an asset undoes one after the question
  `undoFixedAssetValueChangeConfirmDialogData`, and the schedule shows what they change. A goodwill is disposed of only
  once the user confirms that its business was given up with it. A disposal recorded by mistake is undone after the
  question `undoFixedAssetDisposalConfirmDialogData`. The new paths are `valueChanges` and `cancellation`.
- The posting rules of a fiscal year show and change the accounts of write-offs, `badDebtAccounts` and
  `badDebtRecoveryAccountId`, and of the fixed assets, `depreciationAccountId`, `fixedAssetDisposalAccountId`,
  `fixedAssetWriteDownAccountId` and `fixedAssetWriteUpAccountId`, where the api offers them. The form kept them before
  without showing them.
- The posting rules show and change `exchangeLossAccountId` and `exchangeGainAccountId` where the api offers them, the
  accounts of what paying something in another currency costs more or less than it was recorded at, with the new labels
  `exchangeLossAccount` and `exchangeGainAccount` of the fiscal years. The open questions about the VAT name the
  exchange rates of a month that aren't published yet.
- The posting rules show and change `fixedAssetAccounts` where the api offers it, the accounts of the depreciation, the
  write-downs and the write-ups of the fixed assets of some asset accounts, like buildings or vehicles, as rows of
  `PostingRuleFixedAssetAccounts`.
- `JournalEntryOptionUtilities` of `@service-soft/ngx-bookkeeping/api` loads the entries a query matches as options of a
  select.
- With `canManageFixedAssets`, a recorded expense on an asset account is recorded as the fixed asset it bought, from its
  menu, in a form that starts with what the api proposes from it.
- The dialog that changes an open fiscal year changes its end while no fiscal year follows, like for a short fiscal
  year, and asks the api again what the year needs with it, like the consent to a change of the fiscal year of zibri
  3.5, showing what the api says about it above the form. `isLatest` of `FiscalYear` tells whether another one follows.
  New fiscal years labels `changeEndHint` and `followedEndHint`.
- The annual statement offers the closing of a fiscal year only once its last day has passed, and says from when on
  instead, with the new fiscal years label `notEndedYet`, as zibri 3.5 refuses it before. `hasEnded` of
  `BookkeepingFiscalYearUtilities` tells.
- The form of an expense fills itself in from the e-invoice the user chooses as the receipt, its xml or a pdf that
  carries one, which it also takes now. It fills in the number and days of the document, its currency, the items, and
  the supplier while the form has none. The receipt then says what
  was read and what of it doesn't add up, or why it wasn't read, like for a credit note. While the supplier isn't the
  seller of the invoice, by VAT ID or name, the new checkbox `supplierConfirmed` has to be checked to save it, which
  isn't saved. A file without an e-invoice and an api without the route change nothing. `resolveReceiptProposal` of
  the `BookkeepingService` reads the route of zibri 3.5 below `paths.receipts`, at the new path `receiptProposal`,
  `'proposal'`. New expense labels `receiptRead`, `receiptFindings`, `supplierConfirmed` and `supplierMismatch`.

### Fixes
- The accounts a conformance asks of the posting rules show the description the api gives them.
- `ngx-fiscal-year-details` shows nothing while the fiscal year holds nothing for its statements, like in the
  annual statement, instead of its heading alone.
- The buttons that close a dialog, remove a line, rule, total or receipt, copy a value to fill in and download a protocol
  are icons, named like before.
- The journal shows the latest entries first, so what was just posted is on its first page. It asks the api for them
  with `order=DESC`, which needs `zibri` 3.5.0: `order` of the `JournalEntryQueryModel` that `resolveEntries` takes.
  The pdf of the journal keeps the order of the days.
- The dialog that records a notice of the tax office and the dialog of the disclosure of the HGB open wide (`lg`), so
  their fields and steps no longer squeeze into the width of a question.
- The balance sheet and the income statement list the accounts reported in a position below it, and a position shows
  and hides what is below it, shown at first while its amount isn't 0, like the content of the E-Bilanz. Both are
  `ui-tree-table` of `@service-soft/ui/tree-table` now, which needs `@service-soft/ui` 22.5.1.
- The last step of the annual statement of a closed fiscal year with an obligation still open no longer says that every
  step is done: its button says "Close" (`finishWithOpenObligations` of the labels) in place of "Finish", and the view
  says that not every obligation is done (`obligationsOpen`). The status of such a fiscal year in `annual-statements`
  says "Obligations open" in place of "Closed".
- The startup check of `provideAnnualStatementObligationActions` runs only in the browser, not while a page is rendered
  on the server, and names `obligationKindsRoute` of the api only when the route is missing, a `404`.
- The posting rules offer a rule for a bank account only while one of `resolveBankAccounts` is left without a rule,
  at most one rule per bank account, instead of rules whose select has nothing to choose. While the app has no bank
  account, the info button beside the list says so, with the new label `noBankAccounts` of `fiscalYears`.
- Adding a fiscal year takes no end more months after its start than `maxMonths` of the proposal of the api allows,
  12 by § 240 (2) HGB, which the api of zibri 3.5 refuses as well. `BookkeepingDayUtilities.resolvePeriodEnd` resolves
  the last day of a period of months.
- The first step of the E-Bilanz offers to mark a fiscal year without records as filed elsewhere, like one filed with
  another program before the books were kept here, which can have no version of the taxonomy to prepare it with. It
  asks first, and only shows with `apiRecordsFiledElsewhere: true` of `provideEBilanzConfig`, for an api with
  `filedElsewhereRoute` of the `EBilanzController` of zibri 3.5, to a user who may send. `recordFiledElsewhere` of
  `EBilanzService` sends it, to the path `filedElsewhere`.
- The balance sheet and the income statement say why the api refused them with a `409`, like a fiscal year without its
  average number of employees, instead of only that the books couldn't be loaded. A view extending
  `BookkeepingViewDirective` does the same by overriding `loadingConflict`, with `findConflictMessage`.
- The journal entry form asks before it posts an entry, which is only reversed afterwards, instead of posting it at
  once.
- The E-Bilanz certificate asks before a certificate replaces the one uploaded, with its PIN, which can't be restored.
- The ledger, the trial balance and the statements show only that the books have no fiscal year yet
  while they have none, without their filters or the download. Their filters show once the fiscal years loaded, so
  they don't show and hide again while they load.
- The period filter of the journal and the ledger keeps its start and end in one row.
- `ngx-expenses` only records a draft whose document date an open fiscal year holds, which the api requires: the
  button is disabled until then, and the draft says why (`notRecordable` of the labels). While the books have no
  fiscal year, the expenses say that they are kept as drafts until one is added (`draftsWithoutFiscalYears`).

## 22.5.0

### Breaking changes
- Requires `zibri-contract` 3.4: raise it to `^3.4.0` in the app.
- `lastPosting` of `BookkeepingService` is a `BookkeepingPosting`, the `JournalEntryDetailsModel` posted or the
  `ExpenseModel` whose recording or correction posted its entry, as it changes with those as well: an app that reads
  the entry of it checks that it is one, like with `'lines' in posting`.

### Features
- `@service-soft/ngx-bookkeeping/expenses`: the expenses, searched by document number or supplier, a page at a time,
  each with its receipt to download. With `canManage`, a new expense is entered as a draft in a dialog, with its
  supplier, its amounts per VAT rate, whose VAT the form suggests, and its receipt; a draft is changed, recorded or
  deleted, and a recorded expense corrected once. `ngx-expense-form` is the form on its own. Needs the bookkeeping plugin of
  zibri 3.4, which serves the file of a receipt and names the correction of an expense.
- `BookkeepingService` sends the requests of the expenses and their receipts, and the config has `canManageExpenses`,
  the texts of `labels.expenses`, and the questions before recording an expense and deleting a draft. Recording and
  correcting an expense change `lastPosting`, so the journal and the closing load again.
- The E-Bilanz view counts a fiscal year whose E-Bilanz was filed elsewhere, a record of the kind `filed-elsewhere` of
  zibri 3.4, as filed, and names it "Filed elsewhere" among the records (`labels.eBilanz.records.kinds`).

## 22.4.0

First release.

### Features
- `@service-soft/ngx-bookkeeping/api`: `BookkeepingService`, `EBilanzService`, their configs and the utilities for
  amounts, days and fiscal years.
- `@service-soft/ngx-bookkeeping/journal` and `/journal-entry-form`: the journal, reversing an entry, and posting a
  balanced one.
- `@service-soft/ngx-bookkeeping/ledger`, `/trial-balance`, `/statement`, `/balance-sheet` and `/income-statement`: the
  reports, the statements with the year before and as a pdf.
- `@service-soft/ngx-bookkeeping/fiscal-years`: the fiscal years, their closing with proposals, the export for a tax
  audit, and reopening a closed year with `canReopen` of the config. A year whose E-Bilanz was filed asks for a
  confirmation, once `provideFiscalYearFilingResolver(EBilanzService)` tells it which ones are.
- `@service-soft/ngx-bookkeeping/e-bilanz`: preparing, reviewing, testing and filing the E-Bilanz of a fiscal year in
  steps, with its records, account mappings and certificate in tabs. The transmission runs in the background and the
  view follows it. A transmission that may have been sent stays open until its result is known or it is confirmed as
  not received, and a filing after the first one is a correction, with its `revisionStatus`.
- The German translation of the texts ships with the package (`locale/messages.de.xlf`).
