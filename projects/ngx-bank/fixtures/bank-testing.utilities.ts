import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FakeAnswer } from 'testing/http';

import { BankBackendUtilities } from './bank-backend.utilities';

/**
 * Utilities for the specs of the views of the bank, which render them against the answers of the fixtures.
 */
export abstract class BankTestingUtilities {
    /**
     * Answers the requests of a view until it sends none and is stable, and renders it. A view loads in rounds, like the
     * matches of the transactions once these arrived, and a search is sent a moment after what it depends on changed.
     * @param fixture - The fixture of the view.
     * @param answers - What to answer, like BankBackendUtilities.getAnswers with changes.
     * @returns The requests it answered, to check what they sent.
     */
    static async settle(fixture: ComponentFixture<unknown>, answers: Record<string, FakeAnswer>): Promise<TestRequest[]> {
        const controller: HttpTestingController = TestBed.inject(HttpTestingController);
        const answered: TestRequest[] = [];
        let requests: TestRequest[] = [];
        // a request that is still open keeps the fixture from becoming stable, so every round is answered before it is
        // awaited, and the view gets the time to send the requests of the next round.
        do {
            TestBed.tick();
            await new Promise(resolve => setTimeout(resolve));
            TestBed.tick();
            requests = BankBackendUtilities.flushAll(controller, answers);
            answered.push(...requests);
            await new Promise(resolve => setTimeout(resolve));
        }
        while (requests.length || !fixture.isStable());
        return answered;
    }

    /**
     * Finds the answered requests of a path.
     * @param requests - The answered requests.
     * @param url - The url of the path, like '/api/bank/transactions'.
     * @returns The requests of the path, in the order they were answered.
     */
    static findRequests(requests: TestRequest[], url: string): TestRequest[] {
        return requests.filter(request => request.request.url === url);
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
     * Types a text into an input like a user does.
     * @param fixture - The fixture to render afterwards.
     * @param input - The input.
     * @param text - What to type.
     */
    static async type(fixture: ComponentFixture<unknown>, input: HTMLInputElement | null | undefined, text: string): Promise<void> {
        if (input == undefined) {
            throw new Error('There is no such input.');
        }
        input.value = text;
        input.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
        input.dispatchEvent(new Event('blur'));
        await this.render(fixture);
    }

    /**
     * Chooses an option of an autocomplete like a user does: types its label and clicks it.
     * @param fixture - The fixture to render afterwards.
     * @param input - The input of the autocomplete.
     * @param label - The label of the option.
     */
    static async choose(fixture: ComponentFixture<unknown>, input: HTMLInputElement | null | undefined, label: string): Promise<void> {
        if (input == undefined) {
            throw new Error('There is no such autocomplete.');
        }
        input.value = label;
        input.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
        await this.render(fixture);
        this.findOption(label).click();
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
        this.findOption(option).click();
        await this.render(fixture);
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

    // by its label alone, which a description may follow.
    private static findOption(label: string): HTMLElement {
        const option: HTMLElement | undefined = [...document.querySelectorAll<HTMLElement>('[role="option"]')]
            .find(candidate => (candidate.querySelector('ui-input-option-text > span') ?? candidate).textContent.trim() === label);
        if (option == undefined) {
            throw new Error(`There is no option "${label}".`);
        }
        return option;
    }
}