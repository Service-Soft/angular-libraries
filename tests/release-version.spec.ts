import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, test } from 'vitest';

import { BumpVersionUtilities } from '../scripts/bump-version';
import { ReleaseVersionUtilities } from '../scripts/release-version';

const ROOT: string = path.resolve(import.meta.dirname, '..');

/**
 * Runs git in a repository.
 * @param repository - The repository.
 * @param args - The arguments of git.
 */
function git(repository: string, ...args: string[]): void {
    execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...args], {
        cwd: repository,
        stdio: 'ignore'
    });
}

describe('ReleaseVersionUtilities', () => {
    test('releases the one version every library has, and refuses libraries with different ones', () => {
        expect(ReleaseVersionUtilities.resolveVersion([
            { name: '@service-soft/ui', version: '22.0.0', directory: 'ui' },
            { name: '@service-soft/ngx-pwa', version: '22.0.0', directory: 'ngx-pwa' }
        ])).toBe('22.0.0');
        expect(() => ReleaseVersionUtilities.resolveVersion([
            { name: '@service-soft/ui', version: '22.0.0', directory: 'ui' },
            { name: '@service-soft/ngx-pwa', version: '0.0.1', directory: 'ngx-pwa' }
        ])).toThrow('release:bump');
    });

    // the release workflow publishes the libraries it lists, in that order: a library missing there is never published.
    // Those with a version of their own come from the output of the release script instead.
    test('the release workflow publishes every library that isn\'t private and shares the version, ui first', () => {
        const workflow: string = readFileSync(path.join(ROOT, '.github/workflows/cd.yml'), 'utf8');
        const listed: string[] = /^\s*LIBRARIES: (.+)$/m.exec(workflow)?.[1]?.trim().split(' ') ?? [];
        const published: string[] = BumpVersionUtilities.findPublishedManifests(path.join(ROOT, 'projects'))
            .filter(manifestPath => !BumpVersionUtilities.isIndependent(manifestPath))
            .map(manifestPath => path.basename(path.dirname(manifestPath)));

        expect(listed[0]).toBe('ui');
        expect([...listed].sort((a, b) => a.localeCompare(b))).toEqual(published.sort((a, b) => a.localeCompare(b)));
    });

    test('tags the newest major latest, a fix to an older one latest-<major>, and a prerelease next', () => {
        expect(ReleaseVersionUtilities.resolveDistTag('22.0.0', undefined)).toBe('latest');
        expect(ReleaseVersionUtilities.resolveDistTag('22.1.0', '22.0.0')).toBe('latest');
        expect(ReleaseVersionUtilities.resolveDistTag('23.0.0', '22.4.1')).toBe('latest');
        expect(ReleaseVersionUtilities.resolveDistTag('22.4.2', '23.0.0')).toBe('latest-22');
        expect(ReleaseVersionUtilities.resolveDistTag('23.0.0-next.1', '22.4.1')).toBe('next');
    });

    describe('a library with a version of its own', () => {
        let repository: string;

        // a repository with the library 'definitions' released at 1.0.0
        function createRepository(): string {
            repository = mkdtempSync(path.join(tmpdir(), 'release-version-'));
            mkdirSync(path.join(repository, 'projects/definitions'), { recursive: true });
            mkdirSync(path.join(repository, 'projects/other'), { recursive: true });
            writeFileSync(path.join(repository, 'projects/definitions/index.ts'), 'export {};\n');
            writeFileSync(path.join(repository, 'projects/other/index.ts'), 'export {};\n');
            git(repository, 'init', '--quiet');
            git(repository, 'add', '.');
            git(repository, 'commit', '--quiet', '-m', 'release');
            git(repository, 'tag', ReleaseVersionUtilities.getReleaseTag('definitions', '1.0.0'));
            return repository;
        }

        afterEach(() => {
            rmSync(repository, { recursive: true, force: true });
        });

        test('passes while it is as released, also when another library changed', () => {
            const root: string = createRepository();
            writeFileSync(path.join(root, 'projects/other/index.ts'), 'export const changed: boolean = true;\n');

            expect(() => ReleaseVersionUtilities.validateUnchangedSinceRelease(root, 'definitions', '1.0.0')).not.toThrow();
        });

        test('refuses a change since the release of its version, committed or not, and a new file', () => {
            const root: string = createRepository();
            writeFileSync(path.join(root, 'projects/definitions/index.ts'), 'export const changed: boolean = true;\n');

            expect(() => ReleaseVersionUtilities.validateUnchangedSinceRelease(root, 'definitions', '1.0.0'))
                .toThrow('npm run release:bump -- definitions');
            git(root, 'commit', '--quiet', '-am', 'change');
            expect(() => ReleaseVersionUtilities.validateUnchangedSinceRelease(root, 'definitions', '1.0.0')).toThrow('index.ts');
            git(root, 'reset', '--quiet', '--hard', 'definitions@1.0.0');
            writeFileSync(path.join(root, 'projects/definitions/added.ts'), 'export {};\n');
            expect(() => ReleaseVersionUtilities.validateUnchangedSinceRelease(root, 'definitions', '1.0.0')).toThrow('added.ts');
        });

        test('passes a change once its version is bumped past the released one', () => {
            const root: string = createRepository();
            writeFileSync(path.join(root, 'projects/definitions/index.ts'), 'export const changed: boolean = true;\n');

            expect(() => ReleaseVersionUtilities.validateUnchangedSinceRelease(root, 'definitions', '1.1.0')).not.toThrow();
        });
    });

    // the guarantees of a version of its own, for the libraries of this workspace: what changed has a new version, and
    // every library that requires it requires that version
    test.for(BumpVersionUtilities.INDEPENDENT_LIBRARIES)('%s has a new version for every change since its release, which every library requires', library => {
        const manifestPath: string = path.join(ROOT, 'projects', library, 'package.json');
        const { version } = JSON.parse(readFileSync(manifestPath, 'utf8')) as { version: string };

        expect(() => ReleaseVersionUtilities.validateUnchangedSinceRelease(ROOT, library, version)).not.toThrow();
        expect(() => BumpVersionUtilities.validateRequiredRanges(BumpVersionUtilities.findPublishedManifests(path.join(ROOT, 'projects')), manifestPath))
            .not.toThrow();
    });
});
