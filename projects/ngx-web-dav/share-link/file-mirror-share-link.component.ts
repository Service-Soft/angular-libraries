import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, InputSignal, linkedSignal, LOCALE_ID, Signal, signal, WritableSignal } from '@angular/core';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { FileMirrorService, FileMirrorShareLinkLabels, WEB_DAV_CONFIG, WebDavConfig } from '@service-soft/ngx-web-dav/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { ConfirmDialogComponent, DialogService } from '@service-soft/ui/dialog';
import { LinkComponent } from '@service-soft/ui/link';
import { FileMirrorShareLinkModel } from 'zibri-contract';

/**
 * The link a Nextcloud shares a file or a folder by, to read, at the file mirror api of provideWebDavConfig:
 * `<ngx-web-dav-share-link [connectionId]="nextcloudId" path="files/agency/Customers/Ada Lovelace" />`. A button
 * shows the link, the one the api created for the path before or a new one, with a button that copies it and one that
 * revokes it after a question. What the api refuses, like a connection that is not to a Nextcloud, shows its message.
 * Show it to users with `file-mirror.manage`, which every request of it needs.
 */
@Component({
    selector: 'ngx-web-dav-share-link',
    templateUrl: './file-mirror-share-link.component.html',
    imports: [ButtonComponent, CalloutComponent, LinkComponent],
    host: { class: 'block' }
})
export class FileMirrorShareLinkComponent {
    /**
     * The config of the WebDAV connections and the file mirror.
     */
    protected readonly config: WebDavConfig = inject(WEB_DAV_CONFIG);

    /**
     * The id of the WebDAV connection to the Nextcloud.
     */
    readonly connectionId: InputSignal<string> = input.required<string>();

    /**
     * The path of the file or the folder, relative to the url of the connection. For a mirrored file, the path it was
     * mirrored to, which finds it where somebody moved it.
     */
    readonly path: InputSignal<string> = input.required<string>();

    /**
     * The password a link created asks for, or undefined for one that opens without.
     */
    readonly password: InputSignal<string | undefined> = input<string>();

    /**
     * The day a link created expires at the end of, like '2027-01-31', or undefined for one that doesn't.
     */
    readonly expiresOn: InputSignal<string | undefined> = input<string>();

    /**
     * The texts of the share link.
     */
    protected readonly labels: FileMirrorShareLinkLabels = this.config.labels.shareLink;

    /**
     * The link that shows, or undefined until the user asked for it. It is forgotten once the path changes.
     */
    protected readonly link: WritableSignal<FileMirrorShareLinkModel | undefined> = linkedSignal({
        source: () => [this.connectionId(), this.path()],
        computation: () => undefined
    });

    /**
     * When the link expires, in words, or undefined for a link that doesn't.
     */
    protected readonly expiry: Signal<string | undefined> = computed(() => {
        const day: string | null | undefined = this.link()?.expiresOn;
        if (day == undefined) {
            return undefined;
        }
        // a day, which has no time zone: formatted at midnight UTC, in UTC
        const formatted: string = new Intl.DateTimeFormat(this.locale, { ...this.config.dateFormat, timeZone: 'UTC' })
            .format(new Date(`${day}T00:00:00Z`));
        return this.labels.expiresOn(formatted);
    });

    /**
     * Whether the view waits for the api.
     */
    protected readonly busy: WritableSignal<boolean> = signal(false);

    /**
     * Why the api refused the request, one paragraph each, or none.
     */
    protected readonly error: WritableSignal<string[]> = signal([]);

    /**
     * What the view last said about a change, read by screen readers as it changes.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    private readonly fileMirrorService: FileMirrorService = inject(FileMirrorService);

    private readonly dialogService: DialogService = inject(DialogService);

    private readonly injector: Injector = inject(Injector);

    private readonly element: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    private readonly document: Document = inject(DOCUMENT);

    private readonly locale: string = inject(LOCALE_ID);

    /**
     * Shows the link of the path, created by the api where there is none.
     */
    protected async share(): Promise<void> {
        await this.send(async () => {
            this.link.set(await this.fileMirrorService.resolveShareLink({
                connectionId: this.connectionId(),
                path: this.path(),
                ...this.password() == undefined ? {} : { password: this.password() },
                ...this.expiresOn() == undefined ? {} : { expiresOn: this.expiresOn() }
            }));
            this.announcement.set(this.labels.shared);
            this.focusAfterRender('copy');
        });
    }

    /**
     * Copies the link, or says that the browser refused to.
     */
    protected async copy(): Promise<void> {
        const url: string | undefined = this.link()?.url;
        this.error.set([]);
        this.announcement.set('');
        // undefined without a secure context, like on plain http, where the user copies the link themselves
        const clipboard: Clipboard | undefined = this.document.defaultView?.navigator.clipboard;
        const copied: boolean = url != undefined && clipboard != undefined && await clipboard.writeText(url).then(() => true, () => false);
        if (!copied) {
            this.error.set([this.labels.copyFailed]);
            return;
        }
        this.announcement.set(this.labels.copied);
    }

    /**
     * Revokes the link, after asking. Sharing again then creates a new one.
     */
    protected async revoke(): Promise<void> {
        this.error.set([]);
        this.announcement.set('');
        const confirmed: boolean | undefined = await this.dialogService.open<boolean>(ConfirmDialogComponent, {
            title: this.labels.revokeQuestion,
            paragraphs: [this.labels.revokeWarning],
            confirmButtonLabel: this.labels.revoke,
            cancelButtonLabel: this.labels.cancel,
            confirmButtonColor: 'error'
        }).closed;
        if (confirmed !== true) {
            return;
        }
        await this.send(async () => {
            await this.fileMirrorService.revokeShareLink(this.connectionId(), this.path());
            this.link.set(undefined);
            this.announcement.set(this.labels.revoked);
            this.focusAfterRender('share');
        });
    }

    // a request of the view: what the api refuses shows, and the view stays as it was
    private async send(request: () => Promise<void>): Promise<void> {
        if (this.busy()) {
            return;
        }
        this.busy.set(true);
        this.error.set([]);
        this.announcement.set('');
        try {
            await request();
        }
        catch (error) {
            this.error.set(this.resolveErrorParagraphs(error));
        }
        finally {
            this.busy.set(false);
        }
    }

    // the button that was focused is gone once the link shows or is revoked
    private focusAfterRender(button: 'copy' | 'share'): void {
        afterNextRender(
            { write: () => this.element.querySelector<HTMLButtonElement>(`button[data-action="${button}"]`)?.focus() },
            { injector: this.injector }
        );
    }

    // the paragraphs of the message of the api, all of them
    private resolveErrorParagraphs(error: unknown): string[] {
        if (!(error instanceof HttpErrorResponse)) {
            throw error;
        }
        return ErrorResponseUtilities.findMessage(error)?.split('\n') ?? [this.labels.requestFailed];
    }
}