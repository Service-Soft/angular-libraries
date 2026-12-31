import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { EnvironmentProviders, Provider } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EBilanzConfigChanges, provideBookkeepingConfig, provideEBilanzConfig } from '@service-soft/ngx-bookkeeping/api';
import { FakeAnswer, HttpTestingUtilities } from 'testing/http';

import { ACCOUNTS, BOOKKEEPING_BASE_URL, FISCAL_YEARS, SETTINGS, toJson, VAT_STATED_KINDS, VAT_UNCHARGED_KINDS } from './bookkeeping.fixtures';
import { E_BILANZ_BASE_URL } from './e-bilanz.fixtures';
import { FakeEBilanzBackend } from './fake-e-bilanz-backend.model';

/**
 * Utilities for the specs of the views of the books, which render them against the answers of the fixtures.
 */
export abstract class BookkeepingTestingUtilities {
    /**
     * Gets the providers of a spec of the E-Bilanz: HttpClient on its fake backend, the config of the books with their
     * url, and the config of the E-Bilanz with its url.
     * @param backend - The fake backend of the spec.
     * @param config - The config of the E-Bilanz beside its url.
     * @returns The providers.
     */
    static getEBilanzProviders(backend: FakeEBilanzBackend, config: EBilanzConfigChanges = {}): (Provider | EnvironmentProviders)[] {
        return [
            provideHttpClient(),
            backend.provide(),
            provideBookkeepingConfig({ baseUrl: BOOKKEEPING_BASE_URL }),
            provideEBilanzConfig({ baseUrl: E_BILANZ_BASE_URL, ...config })
        ];
    }

    /**
     * Renders what changed once the requests it sent were answered, which a fake backend does right away, and the
     * focus moved.
     * @param fixture - The fixture.
     */
    static async renderAnswered(fixture: ComponentFixture<unknown>): Promise<void> {
        fixture.detectChanges();
        await fixture.whenStable();
        // the focus moves after the next render
        await new Promise(resolve => setTimeout(resolve));
        await fixture.whenStable();
    }

    /**
     * The answers every view loads first: the settings, the fiscal years and the accounts.
     * @returns The answers, by the method and the path of their request.
     */
    static getBookAnswers(): Record<string, FakeAnswer> {
        return {
            [`GET ${BOOKKEEPING_BASE_URL}/settings`]: { status: 200, body: toJson(SETTINGS) },
            [`GET ${BOOKKEEPING_BASE_URL}/fiscal-years`]: { status: 200, body: toJson(FISCAL_YEARS) },
            [`GET ${BOOKKEEPING_BASE_URL}/accounts`]: { status: 200, body: toJson(ACCOUNTS) },
            [`GET ${BOOKKEEPING_BASE_URL}/settings/vat-method-offers`]: { status: 200, body: [] },
            [`GET ${BOOKKEEPING_BASE_URL}/vat-uncharged-kinds`]: { status: 200, body: toJson(VAT_UNCHARGED_KINDS) },
            [`GET ${BOOKKEEPING_BASE_URL}/vat-stated-kinds`]: { status: 200, body: toJson(VAT_STATED_KINDS) },
            // the books have no obligation with actions of its conformance, the E-Bilanz has one of its own
            [`GET ${BOOKKEEPING_BASE_URL}/obligation-kinds`]: { status: 200, body: [] }
        };
    }

    /**
     * Answers the requests of a view until it sends none, and renders it. A view loads in rounds, like its report once
     * the fiscal years arrived.
     * @param fixture - The fixture of the view.
     * @param answers - What to answer, by the method and the path of the request.
     * @returns The requests it answered, to check what they sent.
     */
    static async settle(fixture: ComponentFixture<unknown>, answers: Record<string, FakeAnswer>): Promise<TestRequest[]> {
        const controller: HttpTestingController = TestBed.inject(HttpTestingController);
        const answered: TestRequest[] = [];
        let requests: TestRequest[] = [];
        // a request that is still open keeps the fixture from becoming stable, so every round is answered before it is
        // awaited, and the view gets the time to send the requests of the next round. A request can also come after a
        // round without any, like that of a field whose code loaded in between, so the rounds go on until it is stable.
        do {
            TestBed.tick();
            await new Promise(resolve => setTimeout(resolve));
            TestBed.tick();
            requests = HttpTestingUtilities.flushAll(controller, answers);
            answered.push(...requests);
            await new Promise(resolve => setTimeout(resolve));
        }
        while (requests.length || !fixture.isStable());
        await fixture.whenStable();
        return answered;
    }

    /**
     * Gets the texts of an element one after the other, as a screen reader reads them.
     * @param element - The element, or null.
     * @returns The texts, separated by single spaces.
     */
    static getText(element: Element | null | undefined): string {
        if (element == undefined) {
            return '';
        }
        const walker: TreeWalker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        const texts: string[] = [];
        while (walker.nextNode()) {
            texts.push(walker.currentNode.textContent ?? '');
        }
        return texts.join(' ').replaceAll(/\s+/g, ' ')
            .trim();
    }

    /**
     * Finds the request of a path among the answered ones.
     * @param requests - The answered requests.
     * @param path - The path below the base url, like 'reports/ledger'.
     * @returns The last request of the path, or undefined when there was none.
     */
    static findRequest(requests: TestRequest[], path: string): TestRequest | undefined {
        return [...requests].reverse().find(request => request.request.url === `${BOOKKEEPING_BASE_URL}/${path}`);
    }

    /**
     * Types a text into an input like a user does.
     * @param fixture - The fixture to render afterwards.
     * @param input - The input.
     * @param text - What to type.
     */
    static async type(
        fixture: ComponentFixture<unknown>,
        input: HTMLInputElement | HTMLTextAreaElement | null | undefined,
        text: string
    ): Promise<void> {
        if (input == undefined) {
            throw new Error('There is no such input.');
        }
        input.value = text;
        input.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
        input.dispatchEvent(new Event('blur'));
        await this.render(fixture);
    }

    /**
     * Chooses an option of a searchable select like a user does: types its label and clicks it.
     * @param fixture - The fixture to render afterwards.
     * @param input - The input of the select.
     * @param label - The label of the option.
     */
    static async choose(fixture: ComponentFixture<unknown>, input: HTMLInputElement | null | undefined, label: string): Promise<void> {
        if (input == undefined) {
            throw new Error('There is no such searchable select.');
        }
        input.value = label;
        input.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
        await this.render(fixture);
        const option: HTMLElement | undefined = this.findOption(label);
        if (option == undefined) {
            throw new Error(`There is no option "${label}".`);
        }
        option.click();
        await this.render(fixture);
    }

    /**
     * Chooses a file in a file input, like the one of a ui-input-file, as the native picker does once the user picked
     * it: the file is the input's, and it says so with change.
     * @param fixture - The fixture.
     * @param root - Where the file input is.
     * @param file - The file.
     * @param index - Which of the file inputs in it, the first by default.
     */
    static async chooseFile(fixture: ComponentFixture<unknown>, root: ParentNode, file: File, index: number = 0): Promise<void> {
        const input: HTMLInputElement | undefined = root.querySelectorAll<HTMLInputElement>('input[type="file"]')[index];
        if (input == undefined) {
            throw new Error('There is no file input.');
        }
        Object.defineProperty(input, 'files', { value: [file], configurable: true });
        input.dispatchEvent(new Event('change'));
        await this.render(fixture);
    }

    /**
     * Chooses an option of a select like a user does: opens it by its label and clicks the option.
     * @param fixture - The fixture to render afterwards.
     * @param root - The element the select is in.
     * @param label - The label of the select.
     * @param option - The label of the option.
     */
    static async select(fixture: ComponentFixture<unknown>, root: HTMLElement, label: string, option: string): Promise<void> {
        const labelElement: HTMLLabelElement | undefined = [...root.querySelectorAll('label')]
            .find(candidate => candidate.textContent.replace('*', '').trim() === label);
        const combobox: HTMLElement | null = root.querySelector(`[role="combobox"][aria-labelledby="${labelElement?.id ?? ''}"]`);
        if (combobox == undefined) {
            throw new Error(`There is no select "${label}".`);
        }
        combobox.click();
        await this.render(fixture);
        const optionElement: HTMLElement | undefined = this.findOption(option);
        if (optionElement == undefined) {
            throw new Error(`There is no option "${option}".`);
        }
        optionElement.click();
        await this.render(fixture);
    }

    // by its label alone, which a description may follow.
    private static findOption(label: string): HTMLElement | undefined {
        return [...document.querySelectorAll<HTMLElement>('[role="option"]')]
            .find(option => (option.querySelector('ui-input-option-text > span') ?? option).textContent.trim() === label);
    }

    /**
     * Renders what changed, without waiting for the fixture to be stable, which a request the change sent would keep
     * it from: settle answers those.
     * @param fixture - The fixture.
     */
    static async render(fixture: ComponentFixture<unknown>): Promise<void> {
        fixture.detectChanges();
        TestBed.tick();
        await new Promise(resolve => setTimeout(resolve));
        TestBed.tick();
    }
}