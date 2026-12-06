import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { EnvironmentProviders, Provider } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ProjectsConfigChanges, provideProjectsConfig } from '@service-soft/ngx-projects/api';
import { provideWebsocketConfig } from '@service-soft/ngx-websocket/websocket';
import { FakeAnswer } from 'testing/http';
import { FakeWebsocket } from 'testing/websocket';

import { ProjectsBackendUtilities } from './projects-backend.utilities';
import { PROJECTS_BASE_URL } from './projects.fixtures';

/**
 * Utilities for the specs of the views of the projects, which render them against the answers of the fixtures.
 */
export abstract class ProjectsTestingUtilities {
    /**
     * Gets the providers of a spec: HttpClient on the testing controller, the router, the fake websocket and the config.
     * @param websocket - The fake websocket of the spec.
     * @param config - The config beside the url.
     * @returns The providers.
     */
    static getProviders(websocket: FakeWebsocket, config: ProjectsConfigChanges = {}): (Provider | EnvironmentProviders)[] {
        return [
            provideHttpClient(),
            provideHttpClientTesting(),
            provideRouter([]),
            provideWebsocketConfig({ url: '/', createClient: websocket.createClient }),
            provideProjectsConfig({ baseUrl: PROJECTS_BASE_URL, ...config })
        ];
    }

    /**
     * Answers the requests of a view until it sends none, and renders it. A view loads in rounds, like the users of a
     * task once the task arrived.
     * @param fixture - The fixture of the view.
     * @param answers - What to answer, like ProjectsBackendUtilities.getAnswers with changes.
     * @returns The requests it answered, to check what they sent.
     */
    static async settle(fixture: ComponentFixture<unknown>, answers: Record<string, FakeAnswer>): Promise<TestRequest[]> {
        const controller: HttpTestingController = TestBed.inject(HttpTestingController);
        const answered: TestRequest[] = [];
        let requests: TestRequest[] = [];
        // a request that is still open keeps the fixture from becoming stable, so every round is answered before it is
        // awaited, and the view gets the time to send the requests of the next round. A round may also wait for code,
        // like the task the board defers, which sends its requests once it loaded.
        do {
            TestBed.tick();
            await new Promise(resolve => setTimeout(resolve));
            TestBed.tick();
            requests = ProjectsBackendUtilities.flushAll(controller, answers);
            answered.push(...requests);
            await new Promise(resolve => setTimeout(resolve));
        }
        while (requests.length || !fixture.isStable());
        await fixture.whenStable();
        return answered;
    }

    /**
     * Renders what changed, without waiting for the fixture to be stable, which a request the change sent would keep it
     * from: settle answers those.
     * @param fixture - The fixture.
     */
    static async render(fixture: ComponentFixture<unknown>): Promise<void> {
        fixture.detectChanges();
        TestBed.tick();
        await new Promise(resolve => setTimeout(resolve));
        TestBed.tick();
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
     * @param input - The input or textarea.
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
     * Chooses an option of a select like a user does: opens it by its label and clicks the option.
     * @param fixture - The fixture to render afterwards.
     * @param root - The element the select is in.
     * @param label - The label of the select.
     * @param option - The label of the option.
     * @returns The labels of every option the select offered.
     */
    static async select(fixture: ComponentFixture<unknown>, root: HTMLElement, label: string, option: string): Promise<string[]> {
        const labelElement: HTMLLabelElement | undefined = [...root.querySelectorAll('label')]
            .find(candidate => candidate.textContent.replace('*', '').trim() === label);
        const combobox: HTMLElement | null = root.querySelector(`[role="combobox"][aria-labelledby="${labelElement?.id ?? ''}"]`);
        if (combobox == undefined) {
            throw new Error(`There is no select "${label}".`);
        }
        combobox.click();
        await this.render(fixture);
        const listboxId: string = combobox.getAttribute('aria-controls') ?? '';
        const options: HTMLElement[] = [...document.querySelectorAll<HTMLElement>(`#${listboxId} [role="option"]`)];
        const chosen: HTMLElement | undefined = options.find(candidate => candidate.textContent.trim() === option);
        if (chosen == undefined) {
            throw new Error(`There is no option "${option}".`);
        }
        chosen.click();
        await this.render(fixture);
        return options.map(candidate => candidate.textContent.trim());
    }

    /**
     * Finds a button by its text or its accessible name.
     * @param root - The element the button is in.
     * @param name - Its text, or its aria-label.
     * @returns The button.
     * @throws {Error} When there is none.
     */
    static findButton(root: ParentNode, name: string): HTMLButtonElement {
        const button: HTMLButtonElement | undefined = [...root.querySelectorAll('button')]
            .find(candidate => candidate.getAttribute('aria-label') === name || candidate.textContent.trim() === name);
        if (button == undefined) {
            throw new Error(`There is no button "${name}".`);
        }
        return button;
    }

    /**
     * Finds the buttons of a text or an accessible name.
     * @param root - The element the buttons are in.
     * @param name - Their text, or their aria-label.
     * @returns The buttons, none when there are none.
     */
    static findButtons(root: ParentNode, name: string): HTMLButtonElement[] {
        return [...root.querySelectorAll('button')]
            .filter(candidate => candidate.getAttribute('aria-label') === name || candidate.textContent.trim() === name);
    }
}