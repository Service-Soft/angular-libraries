import { Location } from '@angular/common';
import { Component, computed, inject, input, InputSignal, output, OutputEmitterRef, Signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { E_BILANZ_CONFIG, EBilanzConfig, EBilanzReviewLabels } from '@service-soft/ngx-bookkeeping/api';
import { CalloutComponent } from '@service-soft/ui/callout';
import { LinkComponent, LinkUtilities } from '@service-soft/ui/link';
import { EBilanzContentModel, EBilanzFindingCode, EBilanzFindingModel } from 'zibri-contract';

import { EBilanzFindingTarget } from './e-bilanz-finding-target.model';
import { EBilanzFindingView } from './e-bilanz-finding-view.model';
import { EBilanzViewUtilities } from './e-bilanz-view.utilities';

/**
 * What the E-Bilanz needs before it can be prepared: each finding with what it is about, linked to it where the
 * E-Bilanz shows it, and the message of the api. A finding about the statement of changes in fixed assets links to the
 * figures of its row, one about a position to its row in the content, and one about an account to the account among
 * those that need a position. A link emits on `chosen`, so the E-Bilanz opens the step or the tab the element is in.
 * Only used by the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-findings',
    templateUrl: './e-bilanz-findings.component.html',
    imports: [CalloutComponent, LinkComponent, RouterLink],
    // the steps move the focus to the findings when they keep the review from going on
    host: { class: 'block', tabindex: '-1' }
})
export class EBilanzFindingsComponent {
    private readonly config: EBilanzConfig = inject(E_BILANZ_CONFIG);

    private readonly location: Location = inject(Location);

    /**
     * The findings.
     */
    readonly findings: InputSignal<EBilanzFindingModel[]> = input.required<EBilanzFindingModel[]>();

    /**
     * The content they are of, whose positions they name, or undefined for none.
     */
    readonly content: InputSignal<EBilanzContentModel | undefined> = input.required<EBilanzContentModel | undefined>();

    /**
     * The numbers of the accounts of the books, which a finding about an account names and links to. None while the
     * E-Bilanz doesn't show the accounts to map, as the user may not map them.
     */
    readonly accountNumbers: InputSignal<Set<string>> = input.required<Set<string>>();

    /**
     * What the ids of the E-Bilanz start with, unique on the page.
     */
    readonly idPrefix: InputSignal<string> = input.required<string>();

    /**
     * Emits the element of a finding whose link the user follows.
     */
    readonly chosen: OutputEmitterRef<EBilanzFindingTarget> = output<EBilanzFindingTarget>();

    /**
     * The texts of what the E-Bilanz needs.
     */
    protected readonly labels: EBilanzReviewLabels = this.config.labels.review;

    /**
     * The findings as they show.
     */
    protected readonly views: Signal<EBilanzFindingView[]> = computed(() => {
        const content: EBilanzContentModel | undefined = this.content();
        const labels: Map<string, string> = new Map([
            ...(content?.positions ?? []).map((position): [string, string] => [position.name, position.label]),
            ...(content?.fixedAssets ?? []).map((row): [string, string] => [row.position, row.label])
        ]);
        return this.findings().map(finding => {
            const name: string = finding.position ?? '';
            const label: string | undefined = labels.get(name);
            const target: EBilanzFindingTarget | undefined = this.findTarget(name, content, finding.code);
            return {
                subject: finding.position == undefined ? this.labels.wholeFinding : label ?? name,
                detail: label == undefined ? '' : name,
                message: finding.message,
                target,
                href: target == undefined ? '' : LinkUtilities.resolveFragmentHref(this.location, target.id),
                journalLink: finding.code === EBilanzFindingCode.BALANCE_SHEET_EMPTY ? this.config.journalLink : undefined
            };
        });
    });

    // the element that lets the user change what the finding asks for comes first: the figures of a row, then the row
    // of a position or of the fixed assets, then the account to map. A tax balance sheet value below 0 is changed by
    // the records of the Überleitungsrechnung, so it shows the row with those values.
    private findTarget(
        name: string,
        content: EBilanzContentModel | undefined,
        code: EBilanzFindingCode | undefined
    ): EBilanzFindingTarget | undefined {
        const prefix: string = this.idPrefix();
        if (content == undefined) {
            return this.findAccountTarget(prefix, name);
        }
        if (code === EBilanzFindingCode.FIXED_ASSET_TAX_VALUE && content.fixedAssets.some(row => row.position === name)) {
            return { id: `${EBilanzViewUtilities.getTargetId(prefix, 'fixed-asset', name)}-tax`, place: 'fixedAssets', values: 'tax' };
        }
        if (EBilanzViewUtilities.findFigurePositions(content, this.findings()).has(name)) {
            return { id: EBilanzViewUtilities.getTargetId(prefix, 'figures', name), place: 'figures' };
        }
        const statement: string | undefined = content.positions.find(position => position.name === name)?.statement;
        if (statement != undefined) {
            const place: EBilanzFindingTarget['place'] = statement === 'balanceSheet' ? 'balanceSheet' : 'incomeStatement';
            return { id: EBilanzViewUtilities.getTargetId(prefix, 'position', name), place };
        }
        return content.fixedAssets.some(row => row.position === name)
            ? { id: EBilanzViewUtilities.getTargetId(prefix, 'fixed-asset', name), place: 'fixedAssets' }
            : this.findAccountTarget(prefix, name);
    }

    private findAccountTarget(prefix: string, name: string): EBilanzFindingTarget | undefined {
        return this.accountNumbers().has(name)
            ? { id: EBilanzViewUtilities.getTargetId(prefix, 'account', name), place: 'account' }
            : undefined;
    }
}