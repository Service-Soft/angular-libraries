import { SftpLogin } from '@service-soft/ngx-backup/api';

/**
 * What the form of an SFTP server logs in with: a password or a private key, or in the form changing one, the login it
 * has.
 */
export type SftpLoginChoice = SftpLogin | 'keep';