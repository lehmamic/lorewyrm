# ADR-043: Publishing npm packages

## Context

Rule plugins outside this repository need the contract `@lorewyrm/plugin-api` as a package. The tools `@lorewyrm/cli` are the second
package, the design system follows. The packages stay in this repository, where the apps use their TypeScript sources without a build. A plugin
built against a published API version must run on the server in production.

## Decision

We will publish our packages to npm automatically after each successful deploy of `main`, from the commit that was deployed.

- **The version triggers a release.** Whoever raises the version in `package.json` in a pull request releases it. A version that
  is not on npm is published and tagged `<package>@<version>`; for any other nothing happens. Nobody sets tags by hand.
- **After the deploy.** So production supports every stable version of the plugin API that is on npm.
- **Major and minor of `@lorewyrm/plugin-api` are the API version.** Tests compare them with `HostApiVersions`,
  `supportedApiVersions` and the shim. The patch is free for changes of the package itself. The first version is 1.11.0.
- **Same version, same content.** CI builds each package. A version that is on npm is compared with it (`npm diff`), and other
  content fails the build. For a version that is not on npm yet CI runs `npm publish --dry-run`, which npm refuses for a
  published one.
- **`dist/` is the package.** `build:package` writes built JavaScript, types and an own `package.json` with the public exports.
  The source `package.json` stays `private` and exports TypeScript, so dev, tests and type check need no build.
- **Previews by hand.** The same workflow, started by hand, publishes `<version>-next.<n>` with the npm tag `next` and no git tag.
  It stops when npm has no released version of another package of this repository that the preview needs.
- **No GitHub release for a package.** The web app links to the latest GitHub release for the download of the Studio.
- **The CLI depends on the plugin API by a range.** The list in `tooling/npm-packages.ts` publishes the API first. Its patch versions are its own, the
  first version is 0.1.0. Private workspaces such as `@lorewyrm/browser-sign-in` are bundled into it.
- **MIT.** The packages are for the plugins of others.

## Status

Accepted

## Consequences

- A new package needs an entry in `tooling/npm-packages.ts`, an option in `publish-packages.yml` and a script `build:package`.
- Every export of a published package is a contract. What only this repository needs stays out, such as
  `@lorewyrm/plugin-api/testing/repository`.
- An update of esbuild or TypeScript can change the output and then needs a patch version.
- The build must not depend on the machine: no absolute path in the output.
- Between a merge and the publishing, CI cannot see a change of content under the new version. The next pull request fails then.
- GitHub lists the tags in the release feed that the Studio reads, see [ADR-028](adr-028-studio-releases-and-updates.md).
