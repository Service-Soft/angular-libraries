import { provideHttpClient } from '@angular/common/http';
import { EnvironmentProviders, Provider } from '@angular/core';
import { ComponentFixture } from '@angular/core/testing';
import { BackupConfigChanges, provideBackupConfig } from '@service-soft/ngx-backup/api';
import { provideWebDavConfig } from '@service-soft/ngx-web-dav/api';
import { HttpTestingUtilities } from 'testing/http';

import { BACKUP_TRANSPORTS_BASE_URL } from './backup.fixtures';
import { FakeBackupTransportsBackend } from './fake-backup-transports-backend.model';
import { FakeWebDavConnectionsBackend } from '../../ngx-web-dav/fixtures/fake-web-dav-connections-backend.model';
import { WEB_DAV_CONNECTIONS_BASE_URL } from '../../ngx-web-dav/fixtures/web-dav.fixtures';

/**
 * Utilities for the specs of the backup transports, which render them against a FakeBackupTransportsBackend, and the
 * WebDAV connections of the fixtures of ngx-web-dav.
 */
export abstract class BackupTestingUtilities {
    /**
     * Gets the providers of a spec: HttpClient on the fake backends, and the configs with their urls.
     * @param backend - The fake backend of the spec.
     * @param config - The config beside the url.
     * @param webDav - The fake WebDAV connections, those of the fixtures by default.
     * @returns The providers.
     */
    static getProviders(
        backend: FakeBackupTransportsBackend,
        config: BackupConfigChanges = {},
        webDav: FakeWebDavConnectionsBackend = new FakeWebDavConnectionsBackend()
    ): (Provider | EnvironmentProviders)[] {
        return [
            provideHttpClient(),
            HttpTestingUtilities.provideBackend(request => backend.findAnswer(request) ?? webDav.findAnswer(request)),
            provideBackupConfig({ baseUrl: BACKUP_TRANSPORTS_BASE_URL, ...config }),
            provideWebDavConfig({ baseUrl: WEB_DAV_CONNECTIONS_BASE_URL })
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

    /**
     * Types a value into a textarea, which fires its input event like typing does.
     * @param root - The element the textarea is in.
     * @param name - The name of the textarea.
     * @param value - The value to type.
     * @throws {Error} When there is no such textarea.
     */
    static typeText(root: ParentNode, name: string, value: string): void {
        const textarea: HTMLTextAreaElement | null = root.querySelector<HTMLTextAreaElement>(`textarea[name="${name}"]`);
        if (textarea == undefined) {
            throw new Error(`There is no textarea named "${name}".`);
        }
        textarea.value = value;
        textarea.dispatchEvent(new Event('input'));
    }

    /**
     * Finds a button by its text.
     * @param root - The element the button is in.
     * @param text - Its text.
     * @returns The button.
     * @throws {Error} When there is none.
     */
    static findButton(root: ParentNode, text: string): HTMLButtonElement {
        const button: HTMLButtonElement | undefined = [...root.querySelectorAll('button')]
            .find(candidate => candidate.textContent.trim() === text);
        if (button == undefined) {
            throw new Error(`There is no button "${text}".`);
        }
        return button;
    }
}
