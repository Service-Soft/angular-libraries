import { BookkeepingDayUtilities, EBilanzCorrectionStatus, EBilanzFilingLabels, EBilanzLabels, EBilanzService } from '@service-soft/ngx-bookkeeping/api';
import { EntityActionWithForm, EntityFile, formAction } from '@service-soft/ngx-entity/entity';
import { EBilanzAccountingStandard,
    EBilanzContentModel,
    EBilanzFilingKind,
    EBilanzFilingModel,
    EBilanzFindingModel,
    EBilanzFixedAssetInputModel,
    EBilanzPreparationInputModel,
    EBilanzRevisionStatus,
    EBilanzStateModel,
    EBilanzTransmissionModel,
    EBilanzTransmissionStatus } from 'zibri-contract';

import type { EBilanzManualFiling } from './e-bilanz-manual-filing.entity';
import { EBilanzOutcome } from './e-bilanz-outcome.model';
import { EBilanzPhase } from './e-bilanz-phase.type';

const ACCOUNTING_STANDARDS: EBilanzAccountingStandard[] = [
    EBilanzAccountingStandard.UNIFIED,
    EBilanzAccountingStandard.TAX,
    EBilanzAccountingStandard.COMMERCIAL
];

// the balance sheets of books the tax balance sheet states as they are, of which either is legitimate
const BOOKS_ACCOUNTING_STANDARDS: EBilanzAccountingStandard[] = [EBilanzAccountingStandard.UNIFIED, EBilanzAccountingStandard.TAX];

const CORRECTION_STATUSES: EBilanzCorrectionStatus[] = [
    EBilanzRevisionStatus.CORRECTED,
    EBilanzRevisionStatus.CHANGED,
    EBilanzRevisionStatus.CORRECTED_AND_CHANGED,
    EBilanzRevisionStatus.MORE_DETAIL,
    EBilanzRevisionStatus.OTHER_CORRECTION
];

/**
 * What the parts of the E-Bilanz read from its state and its content alike: how far it is filed, the latest
 * preparation and the records of it, where its transmissions stand, and the rows of the statement of changes in fixed
 * assets the findings ask figures of. Only used by the E-Bilanz.
 */
export abstract class EBilanzViewUtilities {
    /**
     * Resolves how far the E-Bilanz is filed, which the step of filing it opens at follows. A filed E-Bilanz whose
     * books changed since is prepared again, as a correction, so it is 'outdated' then, and 'prepared' or 'tested'
     * once its correction is.
     * @param state - The E-Bilanz of the fiscal year.
     * @returns Filed as prepared, prepared before the books changed, prepared with an accepted test of the same
     * content, prepared, or not prepared.
     */
    static resolvePhase(state: EBilanzStateModel): EBilanzPhase {
        const preparation: EBilanzFilingModel | undefined = this.findPreparation(state);
        if (preparation == undefined) {
            return state.filed ? 'filed' : 'unprepared';
        }
        if (!state.preparationCurrent) {
            return 'outdated';
        }
        if (this.isFiled(state, preparation)) {
            return 'filed';
        }
        return this.findAcceptedTest(state, preparation) == undefined ? 'prepared' : 'tested';
    }

    /**
     * Whether the latest preparation is what preparing the E-Bilanz with an input would prepare now: prepared as the
     * books state it, with the same balance sheet, figures and revision status. Sending it as a test or downloading it
     * prepares it again otherwise.
     * @param state - The E-Bilanz of the fiscal year.
     * @param input - What a preparation would send now.
     * @returns Whether it is.
     */
    static isPreparedAs(state: EBilanzStateModel, input: EBilanzPreparationInputModel): boolean {
        const prepared: EBilanzPreparationInputModel | null | undefined = this.findPreparation(state)?.input;
        // a preparation states `original` before the E-Bilanz is filed, which the input leaves out
        return prepared != undefined
            && state.preparationCurrent
            && prepared.accountingStandard === input.accountingStandard
            && (prepared.revisionStatus ?? EBilanzRevisionStatus.ORIGINAL) === (input.revisionStatus ?? EBilanzRevisionStatus.ORIGINAL)
            && this.resolveFiguresKey(prepared.fixedAssets ?? []) === this.resolveFiguresKey(input.fixedAssets ?? []);
    }

    /**
     * Finds the transmission that is being sent right now, in the background of the api.
     * @param state - The E-Bilanz of the fiscal year.
     * @returns The transmission, or undefined while none is `transmitting`.
     */
    static findRunningTransmission(state: EBilanzStateModel): EBilanzTransmissionModel | undefined {
        return state.transmissions.find(transmission => transmission.status === EBilanzTransmissionStatus.TRANSMITTING);
    }

    /**
     * Finds the transmissions whose result is not known: `unknown`, or `failed` while they may have been sent. Each
     * keeps one of its kind from being sent until the user marks the E-Bilanz as filed by hand or confirms that ELSTER
     * didn't receive it, as the api refuses it until then. A filing by hand settles those before it.
     * @param state - The E-Bilanz of the fiscal year.
     * @returns The transmissions, the earliest first.
     */
    static findUnsettledTransmissions(state: EBilanzStateModel): EBilanzTransmissionModel[] {
        const manualFiling: number = state.filings.map(filing => filing.kind).lastIndexOf(EBilanzFilingKind.MANUAL_FILING);
        return state.transmissions.filter(transmission => {
            const notKnown: boolean = transmission.status === EBilanzTransmissionStatus.UNKNOWN
                || (transmission.status === EBilanzTransmissionStatus.FAILED && transmission.mayHaveBeenSent);
            return notKnown && state.filings.findIndex(filing => filing.id === transmission.id) > manualFiling;
        });
    }

    /**
     * Finds why sending is disabled by the transmissions of the E-Bilanz: while one runs, and while one of the same
     * kind has a result that is not known.
     * @param state - The E-Bilanz of the fiscal year.
     * @param test - Whether it is about sending as a test.
     * @param labels - The texts of the E-Bilanz.
     * @returns Why, or undefined while the transmissions don't keep it from being sent.
     */
    static findTransmissionReason(state: EBilanzStateModel, test: boolean, labels: EBilanzLabels): string | undefined {
        if (this.findRunningTransmission(state) != undefined) {
            return labels.filing.runningReason;
        }
        return this.findUnsettledTransmissions(state).some(transmission => transmission.test === test)
            ? labels.filing.unsettledReason
            : undefined;
    }

    /**
     * Resolves what the view says once a transmission has its result. A result that is not known says nothing here:
     * the warning about it shows as long as it isn't settled.
     * @param transmission - The transmission, with its result.
     * @param labels - The texts of the E-Bilanz.
     * @returns What to say, or undefined for nothing.
     */
    static resolveTransmissionOutcome(transmission: EBilanzTransmissionModel, labels: EBilanzLabels): EBilanzOutcome | undefined {
        const result: EBilanzFilingModel | null = transmission.result;
        switch (transmission.status) {
            case EBilanzTransmissionStatus.ACCEPTED: {
                const message: string = transmission.test ? labels.filing.testAccepted : labels.filing.transmitted(result?.ticket ?? '');
                return { kind: 'announcement', message, messages: [], recorded: true };
            }
            case EBilanzTransmissionStatus.REFUSED: {
                const message: string = transmission.test ? labels.filing.testRefused : labels.filing.transmissionRefused;
                return { kind: 'refusal', message, messages: result?.messages ?? [], recorded: true };
            }
            case EBilanzTransmissionStatus.FAILED: {
                if (transmission.mayHaveBeenSent) {
                    return undefined;
                }
                const messages: string[] = result == undefined ? [] : this.getErrorParagraphs(result);
                return { kind: 'error', message: labels.filing.failedNotSent, messages, recorded: true };
            }
            case EBilanzTransmissionStatus.TRANSMITTING:
            case EBilanzTransmissionStatus.UNKNOWN:
            case EBilanzTransmissionStatus.NOT_RECEIVED: {
                return undefined;
            }
        }
    }

    /**
     * Gets what a transmitter failed with, as a record of it keeps it.
     * @param filing - The record.
     * @returns The paragraphs of the error, or its message when it has none, and none without an error.
     */
    static getErrorParagraphs(filing: EBilanzFilingModel): string[] {
        if (filing.error == undefined) {
            return [];
        }
        return filing.error.paragraphs.length ? filing.error.paragraphs : [filing.error.message];
    }

    /**
     * Gets how a correction can correct a filed E-Bilanz, in the order they are offered.
     * @returns Every revision status but `original`.
     */
    static getCorrectionStatuses(): EBilanzCorrectionStatus[] {
        return CORRECTION_STATUSES;
    }

    /**
     * Whether a revision status of the api is one a correction states.
     * @param value - The revisionStatus of a preparation.
     * @returns Whether it is one of them, not `original`.
     */
    static isCorrectionStatus(value: EBilanzRevisionStatus | null | undefined): value is EBilanzCorrectionStatus {
        return CORRECTION_STATUSES.some(status => status === value);
    }

    /**
     * Finds why the latest preparation can't be sent or marked as filed, as the api refuses it then.
     * @param state - The E-Bilanz of the fiscal year.
     * @param labels - The texts of the E-Bilanz.
     * @returns That it isn't prepared, was prepared before the books changed or is filed as prepared, or undefined
     * when it can be filed.
     */
    static findPreparationReason(state: EBilanzStateModel, labels: EBilanzLabels): string | undefined {
        const preparation: EBilanzFilingModel | undefined = this.findPreparation(state);
        if (preparation == undefined) {
            return labels.common.notPreparedReason;
        }
        if (!state.preparationCurrent) {
            return labels.common.outdatedReason;
        }
        return this.isFiled(state, preparation) ? labels.filing.filedReason : undefined;
    }

    /**
     * Finds the latest record that files the E-Bilanz: an accepted transmission, or a filing by hand.
     * @param state - The E-Bilanz of the fiscal year.
     * @returns The record, or undefined while it isn't filed.
     */
    static findFiling(state: EBilanzStateModel): EBilanzFilingModel | undefined {
        return state.filings.filter(filing => this.isFiling(filing)).at(-1);
    }

    /**
     * Resolves the balance sheets the E-Bilanz of a fiscal year can state, in the order they are offered: the commercial
     * one with its reconciliation to the tax balance sheet alone where the api proposes it, as the tax balance sheet
     * states the books otherwise then, and else the Einheitsbilanz and a tax balance sheet of its own, which the api
     * refuses the commercial one beside.
     * @param proposed - The balance sheet the api proposes, undefined for none.
     * @returns The values the api takes.
     */
    static resolveAccountingStandardChoices(proposed: EBilanzAccountingStandard | undefined): EBilanzAccountingStandard[] {
        return proposed === EBilanzAccountingStandard.COMMERCIAL ? [EBilanzAccountingStandard.COMMERCIAL] : BOOKS_ACCOUNTING_STANDARDS;
    }

    /**
     * Whether a value of the api is one of the balance sheets the labels name.
     * @param value - The accountingStandard of a content.
     * @returns Whether it is `unified`, `tax` or `commercial`.
     */
    static isAccountingStandard(value: string): value is EBilanzAccountingStandard {
        return ACCOUNTING_STANDARDS.some(standard => standard === value);
    }

    /**
     * Finds the record of the latest preparation, which an export and a transmission send.
     * @param state - The E-Bilanz of the fiscal year.
     * @returns The record, or undefined while it isn't prepared.
     */
    static findPreparation(state: EBilanzStateModel): EBilanzFilingModel | undefined {
        return state.preparationId == undefined ? undefined : state.filings.find(filing => filing.id === state.preparationId);
    }

    /**
     * Finds the latest accepted test of the content of a preparation, after which it can be sent for real.
     * @param state - The E-Bilanz of the fiscal year.
     * @param preparation - The record of the preparation.
     * @returns The record of the test, or undefined while none of the same content was accepted.
     */
    static findAcceptedTest(state: EBilanzStateModel, preparation: EBilanzFilingModel): EBilanzFilingModel | undefined {
        // the records are the earliest first
        return [...state.filings].reverse().find(filing => {
            return filing.kind === EBilanzFilingKind.TEST_TRANSMISSION
                && filing.succeeded
                && filing.contentHash === preparation.contentHash;
        });
    }

    /**
     * Finds the record of the latest test transmission, of whichever content.
     * @param state - The E-Bilanz of the fiscal year.
     * @returns Its record, or undefined while it was never sent as a test.
     */
    static findLatestTest(state: EBilanzStateModel): EBilanzFilingModel | undefined {
        // the records are the earliest first
        return [...state.filings].reverse().find(filing => filing.kind === EBilanzFilingKind.TEST_TRANSMISSION);
    }

    /**
     * Whether the content of a preparation is filed: sent and accepted, or filed by hand. The api refuses to send or
     * record it again then.
     * @param state - The E-Bilanz of the fiscal year.
     * @param preparation - The record of the preparation.
     * @returns Whether a record of its content files it.
     */
    static isFiled(state: EBilanzStateModel, preparation: EBilanzFilingModel): boolean {
        return state.filings.some(filing => filing.contentHash === preparation.contentHash && this.isFiling(filing));
    }

    /**
     * Finds the rows of the statement of changes in fixed assets a finding asks figures of: rows of a position with
     * accounts, the only ones the api takes figures of. A row above them names what the rows below it need.
     * @param content - The content the findings are of.
     * @param findings - The findings.
     * @returns The positions of the rows.
     */
    static findFigurePositions(content: EBilanzContentModel, findings: EBilanzFindingModel[]): Set<string> {
        const named: Set<string> = new Set(findings.map(finding => finding.position ?? ''));
        const withAccounts: Set<string> = new Set(content.positions
            .filter(position => position.accounts.length)
            .map(position => position.name));
        return new Set(content.fixedAssets.map(row => row.position).filter(position => named.has(position) && withAccounts.has(position)));
    }

    /**
     * Gets the id of the element a finding links to: the row of a position, of the statement of changes in fixed
     * assets, the figures of such a row, or an account that needs a position.
     * @param idPrefix - What the ids of the E-Bilanz start with, unique on the page.
     * @param target - What the element shows.
     * @param name - The element name of the position, or the number of the account.
     * @returns The id.
     */
    static getTargetId(idPrefix: string, target: 'position' | 'fixed-asset' | 'figures' | 'account', name: string): string {
        return `${idPrefix}-${target}-${name}`;
    }

    /**
     * Resolves how deep a position is below the top, by the positions it is below.
     * @param name - The name of the position.
     * @param parents - The parent of each position, null at the top.
     * @returns 0 at the top, 1 below it and so on. A parent the map doesn't hold counts as the top.
     */
    static resolveDepth(name: string, parents: Map<string, string | null>): number {
        let depth: number = 0;
        let parent: string | null | undefined = parents.get(name);
        // the parents of the api form a tree, the limit only guards against a loop in data of another api.
        while (parent != undefined && parents.has(parent) && depth < parents.size) {
            depth++;
            parent = parents.get(parent);
        }
        return depth;
    }

    /**
     * Resolves the action that records an E-Bilanz filed by hand, with the id of its fiscal year: its form asks for the
     * protocol of the filing and the day it was filed, which are required, and its code loads only once it opens.
     * @param labels - The texts of filing the E-Bilanz.
     * @param eBilanzService - Records the filing.
     * @param recorded - Runs once it is recorded.
     * @returns The action.
     */
    static resolveManualFilingAction(
        labels: EBilanzFilingLabels,
        eBilanzService: EBilanzService,
        recorded: () => void
    ): EntityActionWithForm<string> {
        return formAction<string, EBilanzManualFiling>({
            label: labels.confirmManualFiling,
            form: {
                entity: async () => (await import('./e-bilanz-manual-filing.entity')).EBilanzManualFiling,
                title: labels.manualFilingTitle,
                paragraphs: [labels.manualFilingText]
            },
            run: async (fiscalYearId, filing) => {
                const protocol: EntityFile | undefined = filing.protocol;
                // the form only submits with a protocol the user chose and the day.
                if (!(protocol instanceof File) || filing.filedOn == undefined) {
                    return;
                }
                await eBilanzService.recordManualFiling(fiscalYearId, protocol, BookkeepingDayUtilities.resolveDay(filing.filedOn));
                recorded();
            }
        });
    }

    // the figures in an order of their own, each amount as a number: the api answers them as it stores them
    private static resolveFiguresKey(rows: EBilanzFixedAssetInputModel[]): string {
        return JSON.stringify(
            rows.flatMap(row => row.values.map(value => `${row.position}:${value.column}=${Number(value.amount)}`)).sort()
        );
    }

    private static isFiling(filing: EBilanzFilingModel): boolean {
        switch (filing.kind) {
            case EBilanzFilingKind.TRANSMISSION: {
                return filing.succeeded;
            }
            case EBilanzFilingKind.MANUAL_FILING:
            case EBilanzFilingKind.FILED_ELSEWHERE: {
                return true;
            }
            case EBilanzFilingKind.PREPARED:
            case EBilanzFilingKind.TEST_TRANSMISSION: {
                return false;
            }
        }
    }
}