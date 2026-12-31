import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, symlinkSync } from 'node:fs';
import path from 'node:path';

const ROOT: string = path.resolve(import.meta.dirname, '..');

/**
 * Builds the libraries and the showcase, which consumes them from node_modules exactly like an external project would,
 * and the storybook of ui.
 */
export function setup(): void {
    ng('run', 'ui:build-storybook');
    // it uses no other library, and has a version of its own
    ng('build', 'entity-form-definitions');
    linkPackage('@service-soft/entity-form-definitions', 'dist/entity-form-definitions');
    ng('build', 'ui');
    // libraries built on ui import it from node_modules, like their consumers do.
    linkPackage('@service-soft/ui', 'dist/ui');
    ng('build', 'ngx-persistence-logger');
    linkPackage('@service-soft/ngx-persistence-logger', 'dist/ngx-persistence-logger');
    ng('build', 'ngx-tracking');
    linkPackage('@service-soft/ngx-tracking', 'dist/ngx-tracking');
    ng('build', 'ngx-pwa');
    linkPackage('@service-soft/ngx-pwa', 'dist/ngx-pwa');
    ng('build', 'ngx-auth');
    linkPackage('@service-soft/ngx-auth', 'dist/ngx-auth');
    ng('build', 'ngx-error-handling');
    linkPackage('@service-soft/ngx-error-handling', 'dist/ngx-error-handling');
    ng('build', 'ngx-navigation');
    linkPackage('@service-soft/ngx-navigation', 'dist/ngx-navigation');
    ng('build', 'ngx-entity');
    linkPackage('@service-soft/ngx-entity', 'dist/ngx-entity');
    // its field of an entity form is built on ngx-entity.
    ng('build', 'ngx-change-sets');
    linkPackage('@service-soft/ngx-change-sets', 'dist/ngx-change-sets');
    ng('build', 'ngx-ecommerce');
    linkPackage('@service-soft/ngx-ecommerce', 'dist/ngx-ecommerce');
    // its review shows the changes of a request with ngx-change-sets, and the messages of the api with ngx-error-handling.
    ng('build', 'ngx-approval-requests');
    linkPackage('@service-soft/ngx-approval-requests', 'dist/ngx-approval-requests');
    // its views show the messages of the api with ngx-error-handling.
    ng('build', 'ngx-bookkeeping');
    linkPackage('@service-soft/ngx-bookkeeping', 'dist/ngx-bookkeeping');
    // its matching reviews the suggestions with ngx-approval-requests, and shows the messages of the api with
    // ngx-error-handling.
    ng('build', 'ngx-bank');
    linkPackage('@service-soft/ngx-bank', 'dist/ngx-bank');
    ng('build', 'ngx-websocket');
    linkPackage('@service-soft/ngx-websocket', 'dist/ngx-websocket');
    // its connections show the messages of the api with ngx-error-handling.
    ng('build', 'ngx-web-dav');
    linkPackage('@service-soft/ngx-web-dav', 'dist/ngx-web-dav');
    // its folders of a WebDAV server or a Nextcloud are reached through the connections of ngx-web-dav, and its view
    // shows the messages of the api with ngx-error-handling.
    ng('build', 'ngx-backup');
    linkPackage('@service-soft/ngx-backup', 'dist/ngx-backup');
    // its boards follow the changes of others through ngx-websocket, the history of a task is ngx-change-sets, and its
    // views show the messages of the api with ngx-error-handling.
    ng('build', 'ngx-projects');
    linkPackage('@service-soft/ngx-projects', 'dist/ngx-projects');
    ng('build', 'testing');
    linkPackage('testing', 'dist/testing');
    ng('build', 'showcase');
}

/**
 * Runs the angular cli in the workspace root.
 * @param args - The arguments passed to the cli.
 */
function ng(...args: string[]): void {
    execFileSync('npx', ['ng', ...args], { cwd: ROOT, stdio: 'inherit' });
}

/**
 * Links a package into node_modules, where consumers would have it installed.
 * @param name - The name of the package.
 * @param target - The directory of the package, relative to the workspace root.
 */
function linkPackage(name: string, target: string): void {
    const linkPath: string = path.join(ROOT, 'node_modules', name);
    rmSync(linkPath, { recursive: true, force: true });
    // a scoped name lives in a directory of its scope, which doesn't exist before the first link.
    mkdirSync(path.dirname(linkPath), { recursive: true });
    symlinkSync(path.relative(path.dirname(linkPath), path.join(ROOT, target)), linkPath);
}