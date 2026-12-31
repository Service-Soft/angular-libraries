import { provideHttpClient } from '@angular/common/http';
import { EnvironmentProviders, Provider } from '@angular/core';
import { ComponentFixture } from '@angular/core/testing';
import { WebDavConfigChanges, provideWebDavConfig } from '@service-soft/ngx-web-dav/api';

import { FakeCalendarConnectionBackend } from './fake-calendar-connection-backend.model';
import { FakeFileMirrorBackend } from './fake-file-mirror-backend.model';
import { FakeWebDavConnectionsBackend } from './fake-web-dav-connections-backend.model';
import { CALENDAR_CONNECTION_URL, FILE_MIRROR_BASE_URL, WEB_DAV_CONNECTIONS_BASE_URL } from './web-dav.fixtures';

/**
 * Utilities for the specs of the WebDAV connections, which render them against a FakeWebDavConnectionsBackend.
 */
export abstract class WebDavTestingUtilities {
    /**
     * Gets the providers of a spec: HttpClient on the fake backend, and the config with its url.
     * @param backend - The fake backend of the spec.
     * @param config - The config beside the url.
     * @returns The providers.
     */
    static getProviders(backend: FakeWebDavConnectionsBackend, config: WebDavConfigChanges = {}): (Provider | EnvironmentProviders)[] {
        return [
            provideHttpClient(),
            backend.provide(),
            provideWebDavConfig({ baseUrl: WEB_DAV_CONNECTIONS_BASE_URL, ...config })
        ];
    }

    /**
     * Gets the providers of a spec of the file mirror: HttpClient on the fake backend, and the config with its url.
     * @param backend - The fake backend of the spec.
     * @param config - The config beside the url.
     * @returns The providers.
     */
    static getFileMirrorProviders(backend: FakeFileMirrorBackend, config: WebDavConfigChanges = {}): (Provider | EnvironmentProviders)[] {
        return [
            provideHttpClient(),
            backend.provide(),
            provideWebDavConfig({ fileMirrorBaseUrl: FILE_MIRROR_BASE_URL, ...config })
        ];
    }

    /**
     * Gets the providers of a spec of the calendar connection: HttpClient on the fake backend, and the config with its
     * url.
     * @param backend - The fake backend of the spec.
     * @param config - The config beside the url.
     * @returns The providers.
     */
    static getCalendarConnectionProviders(
        backend: FakeCalendarConnectionBackend,
        config: WebDavConfigChanges = {}
    ): (Provider | EnvironmentProviders)[] {
        return [
            provideHttpClient(),
            backend.provide(),
            provideWebDavConfig({ calendarConnectionUrl: CALENDAR_CONNECTION_URL, ...config })
        ];
    }

    /**
     * Renders what changed once the requests it sent were answered, which the fake backend does right away.
     * @param fixture - The fixture.
     */
    static async render(fixture: ComponentFixture<unknown>): Promise<void> {
        fixture.detectChanges();
        await fixture.whenStable();
        // the focus moves after the next render
        await new Promise(resolve => setTimeout(resolve));
        await fixture.whenStable();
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
        // text node by text node: angular drops the whitespace between elements, which textContent would then join
        const walker: TreeWalker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        const texts: string[] = [];
        while (walker.nextNode()) {
            texts.push(walker.currentNode.textContent ?? '');
        }
        return texts.join(' ').replaceAll(/\s+/g, ' ')
            .trim();
    }

    /**
     * Chooses an option of a select by its text, through the native select, like an autofill does.
     * @param root - The element the select is in.
     * @param name - The name of the select.
     * @param text - The text of the option.
     * @throws {Error} When there is no such select or option.
     */
    static choose(root: ParentNode, name: string, text: string): void {
        const select: HTMLSelectElement | null = root.querySelector<HTMLSelectElement>(`select[name="${name}"]`);
        const option: HTMLOptionElement | undefined = [...select?.options ?? []].find(candidate => candidate.textContent.trim() === text);
        if (select == undefined || option == undefined) {
            throw new Error(`There is no option "${text}" of the select "${name}".`);
        }
        select.value = option.value;
        select.dispatchEvent(new Event('change'));
    }
}