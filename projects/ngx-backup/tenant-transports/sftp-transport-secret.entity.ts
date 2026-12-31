import { TenantTransportsLabels } from '@service-soft/ngx-backup/api';
import { Property } from '@service-soft/ngx-entity/entity';
import { InputOption } from '@service-soft/ui/input';

import { SftpLoginChoice } from './sftp-login-choice.type';
import { TenantTransportsUtilities } from './tenant-transports.utilities';

/**
 * The login of an SFTP server, in the form of a transport: a password, or a private key with its passphrase if it has
 * one. The api never answers it, so the form of a server that has one keeps it, unless the user sets a new one.
 */
export class SftpTransportSecret {
    /**
     * Whether the server has a login already, which the form then offers to keep. Never sent.
     */
    @Property.boolean({ displayName: 'Stored', required: false, display: false })
    stored?: boolean;

    /**
     * What the server is logged in to with.
     */
    @Property.string({
        displayName: () => TenantTransportsUtilities.getLabels().login,
        description: secret => secret.stored === true
            ? TenantTransportsUtilities.getLabels().keepSecretHint
            : TenantTransportsUtilities.getLabels().secretHint,
        displayStyle: 'dropdown',
        default: 'password',
        loadOptions: async secret => await Promise.resolve(resolveLoginOptions(secret.stored === true)),
        defaultWidths: [12, 12, 12]
    })
    login!: SftpLoginChoice;

    /**
     * The password, while the server is logged in to with one.
     */
    @Property.string({
        displayName: () => TenantTransportsUtilities.getLabels().password,
        password: true,
        confirmation: false,
        passwordStrength: false,
        display: secret => secret.login === 'password',
        defaultWidths: [12, 12, 12]
    })
    password?: string;

    /**
     * The private key in OpenSSH format, while the server is logged in to with one.
     */
    @Property.string({
        displayName: () => TenantTransportsUtilities.getLabels().privateKey,
        description: () => TenantTransportsUtilities.getLabels().privateKeyHint,
        displayStyle: 'textarea',
        display: secret => secret.login === 'privateKey',
        defaultWidths: [12, 12, 12]
    })
    privateKey?: string;

    /**
     * The passphrase of the private key, only for one that is encrypted with it.
     */
    @Property.string({
        displayName: () => TenantTransportsUtilities.getLabels().passphrase,
        description: () => TenantTransportsUtilities.getLabels().passphraseHint,
        password: true,
        confirmation: false,
        passwordStrength: false,
        required: false,
        display: secret => secret.login === 'privateKey',
        defaultWidths: [12, 12, 12]
    })
    passphrase?: string;
}

/**
 * Resolves the ways the server can be logged in to, in the injection context of the field.
 * @param stored - Whether it has a login already, which can then be kept.
 * @returns A password and a private key, after keeping the login it has.
 */
function resolveLoginOptions(stored: boolean): InputOption<SftpLoginChoice>[] {
    const labels: TenantTransportsLabels = TenantTransportsUtilities.getLabels();
    const logins: InputOption<SftpLoginChoice>[] = [
        { label: labels.logins.password, value: 'password' },
        { label: labels.logins.privateKey, value: 'privateKey' }
    ];
    return stored ? [{ label: labels.keepLogin, value: 'keep' }, ...logins] : logins;
}