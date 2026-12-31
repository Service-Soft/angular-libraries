import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * The fields of a package.json that name other packages with a version range.
 */
const DEPENDENCY_FIELDS: readonly string[] = ['dependencies', 'peerDependencies', 'devDependencies', 'optionalDependencies'];

/**
 * The parts of a package.json the bump reads, everything else is kept as it is.
 */
type PackageManifest = Record<string, unknown> & {
    /**
     * The name it is published under, like '@service-soft/ui'.
     */
    name: string,
    /**
     * The version it is published with.
     */
    version: string,
    /**
     * Whether it is never published, like testing.
     */
    private?: boolean
};

/**
 * The version ranges of a dependency field, by the name of the package.
 */
type DependencyRanges = Record<string, string>;

/**
 * Bumps every published library of the workspace to one version, and the ranges they require each other in to it.
 * The libraries follow the major of Angular they are built for, so they are always released together. A library of
 * INDEPENDENT_LIBRARIES has a version of its own instead, bumped on its own along with the ranges that require it.
 */
export abstract class BumpVersionUtilities {
    /**
     * The libraries with a version of their own, by their directory in projects: they use no Angular, so they don't
     * follow its major, and are released whenever they change.
     */
    static readonly INDEPENDENT_LIBRARIES: readonly string[] = ['entity-form-definitions'];

    /**
     * Sets the version of a package.json, and every range of a released library in it to the same version.
     * @param text - The package.json as it is in the file.
     * @param version - The version to release, like '22.0.0'.
     * @param releasedNames - The names of the libraries released together.
     * @returns The package.json as it is written back, in the format of the original.
     */
    static bumpManifest(text: string, version: string, releasedNames: ReadonlySet<string>): string {
        return this.writeManifest(text, { ...this.resolveBumpedRanges(text, version, releasedNames), version });
    }

    /**
     * Sets every range of a released library in a package.json to its version, and keeps the version of the package.
     * @param text - The package.json as it is in the file.
     * @param version - The version the libraries are released with, like '1.1.0'.
     * @param releasedNames - The names of the libraries released with it.
     * @returns The package.json as it is written back, in the format of the original.
     */
    static bumpRanges(text: string, version: string, releasedNames: ReadonlySet<string>): string {
        return this.writeManifest(text, this.resolveBumpedRanges(text, version, releasedNames));
    }

    /**
     * Validates that a version is a complete semver version, like '22.0.0' or '22.1.0-next.1'.
     * @param version - The version from the command line.
     * @throws {Error} When it is none.
     */
    static validateVersion(version: string | undefined): asserts version is string {
        if (version == undefined || !/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version)) {
            throw new Error('usage: npm run release:bump -- [<independent library>] <major.minor.patch>');
        }
    }

    /**
     * Whether a package.json belongs to a library of INDEPENDENT_LIBRARIES.
     * @param manifestPath - The path of the package.json.
     * @returns Whether it does.
     */
    static isIndependent(manifestPath: string): boolean {
        return this.INDEPENDENT_LIBRARIES.includes(path.basename(path.dirname(manifestPath)));
    }

    /**
     * Finds the package.json of every library that gets published: each project that isn't private, like testing.
     * @param projectsPath - The directory of the projects.
     * @returns The paths of their package.json.
     */
    static findPublishedManifests(projectsPath: string): string[] {
        return readdirSync(projectsPath, { withFileTypes: true })
            .filter(entry => entry.isDirectory())
            .map(entry => path.join(projectsPath, entry.name, 'package.json'))
            .filter(manifestPath => {
                try {
                    return (JSON.parse(readFileSync(manifestPath, 'utf8')) as PackageManifest).private !== true;
                }
                catch {
                    // an app like the showcase has no package.json of its own
                    return false;
                }
            });
    }

    /**
     * Validates that every library that requires a library of INDEPENDENT_LIBRARIES requires its version, so that a
     * new version of it is always taken up.
     * @param manifestPaths - The package.json of every published library.
     * @param independentPath - The package.json of the independent library.
     * @throws {Error} Naming each library that requires another version of it.
     */
    static validateRequiredRanges(manifestPaths: readonly string[], independentPath: string): void {
        const { name, version } = JSON.parse(readFileSync(independentPath, 'utf8')) as PackageManifest;
        const outdated: string[] = manifestPaths.flatMap(manifestPath => {
            const manifest: PackageManifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as PackageManifest;
            return DEPENDENCY_FIELDS
                .map(field => (manifest[field] as DependencyRanges | undefined)?.[name])
                .filter(range => range != undefined && range !== `^${version}`)
                .map(range => `${path.basename(path.dirname(manifestPath))} (${range})`);
        });
        if (outdated.length) {
            throw new Error(`${outdated.join(', ')} needs to require ${name} ^${version}: run npm run release:bump -- `
                + `${path.basename(path.dirname(independentPath))} ${version}`);
        }
    }

    /**
     * Finds the name of the package of a package.json.
     * @param manifestPath - The path of the package.json.
     * @returns Its name, like '@service-soft/ui'.
     */
    static findName(manifestPath: string): string {
        return (JSON.parse(readFileSync(manifestPath, 'utf8')) as PackageManifest).name;
    }

    // the package.json with every range of a released library set to its version.
    private static resolveBumpedRanges(text: string, version: string, releasedNames: ReadonlySet<string>): PackageManifest {
        const manifest: PackageManifest = JSON.parse(text) as PackageManifest;
        const bumped: PackageManifest = { ...manifest };
        for (const field of DEPENDENCY_FIELDS) {
            const ranges: DependencyRanges | undefined = manifest[field] as DependencyRanges | undefined;
            if (ranges == undefined) {
                continue;
            }
            bumped[field] = Object.fromEntries(
                Object.entries(ranges).map(([name, range]) => [name, releasedNames.has(name) ? `^${version}` : range])
            );
        }
        return bumped;
    }

    // written the way the files are: four spaces, and a newline at the end only where there was one
    private static writeManifest(text: string, manifest: PackageManifest): string {
        return `${JSON.stringify(manifest, undefined, 4)}${text.endsWith('\n') ? '\n' : ''}`;
    }
}

// only when run as a script, not when a test imports the utilities. `<version>` bumps the libraries that share it,
// `<independent library> <version>` one of INDEPENDENT_LIBRARIES and every range that requires it.
if (process.argv[1] != undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const independent: string | undefined = BumpVersionUtilities.INDEPENDENT_LIBRARIES.find(library => library === process.argv[2]);
    const version: string | undefined = independent == undefined ? process.argv[2] : process.argv[3];
    BumpVersionUtilities.validateVersion(version);
    const manifestPaths: string[] = BumpVersionUtilities.findPublishedManifests(path.resolve(import.meta.dirname, '../projects'));
    const bumpedPaths: string[] = manifestPaths.filter(manifestPath => independent == undefined
        ? !BumpVersionUtilities.isIndependent(manifestPath)
        : path.basename(path.dirname(manifestPath)) === independent);
    const releasedNames: Set<string> = new Set(bumpedPaths.map(manifestPath => BumpVersionUtilities.findName(manifestPath)));
    for (const manifestPath of manifestPaths) {
        const text: string = readFileSync(manifestPath, 'utf8');
        // the libraries that require an independent one only follow its range, and keep the version they share
        writeFileSync(manifestPath, bumpedPaths.includes(manifestPath)
            ? BumpVersionUtilities.bumpManifest(text, version, releasedNames)
            : BumpVersionUtilities.bumpRanges(text, version, releasedNames));
    }
    process.stdout.write(`Bumped ${[...releasedNames].join(', ')} to ${version}.\n`);
}