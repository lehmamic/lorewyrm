# Content packs: build, check, upload

A content pack brings compendium entries and their images for one rule system. The way is the same for every pack and
every system. Model and reasons: [ADR-006](14-decision-log/adr-006-compendium-and-content-packs.md).

Book content never goes into this repository or the container image. Locally the server can import packs from a folder at
start (`Compendium:PackPath`, see `AGENTS.md`); a server in the cluster gets them by upload.

> **Before uploading a pack with book content to production:** a locked entry hides its text and image, but the API still
> returns its rule data (`data`, `rolls`, `choices`). Wait for the license per campaign (task 11) before you upload the
> D&D 2024 pack there.

## 1. Get the role (once)

Uploading needs the Keycloak realm role `administrator`. The local test user has it. In production assign it as described
in [infrastructure/README.md](../infrastructure/README.md#administrators).

## 2. Build

The D&D 2024 pack is built in the repository `dnd-books`:

```bash
uv run tools/compendium/build_pack.py
```

The result is the folder `dist/compendium/dnd-2024-core` with `pack.json` and `images/`. Any other pack has the same
layout; samples are in `src/packages/system-api/fixtures/content-packs/`.

## 3. Check

```bash
node tooling/validate-content-pack.ts <folder>
```

## 4. Upload

```bash
npm run packs:upload -- <folder> --target local
npm run packs:upload -- <folder> --target production
```

The command checks the pack again, opens the browser for the sign-in, and sends the pack as a zip to
`POST /admin/content-packs`. Close a Studio sign-in first: both use the port 47813. `DMTOOL_ISSUER` and `DMTOOL_API_URL`
override the addresses of the target.

## 5. Read the result

| Status | Meaning |
|---|---|
| `imported` | The pack is new |
| `updated` | Only changed entries were written; entries left out of the pack are marked as removed |
| `unchanged` | The server already has exactly this pack |

| Error | What to do |
|---|---|
| 403, or "no realm role" | Assign the role, then run the command again |
| 413 | The archive is larger than 90 MB |
| 422 | The pack or the zip is invalid. Every problem is listed and nothing was written |
| 504, 524 or a lost connection | The import may still be running. Run the command again later, it should report `unchanged` |

Further limits: 5,000 files and 256 MB unpacked. The import uses no transaction: if the server stops in the middle, run
the same upload again and it completes the rest. Uploading the previous version instead goes back to it. Uploads run one
after the other: a second one waits until the first is done.

Uploading unlocks nothing. Text from sources of the kind `book` stays hidden until the source is unlocked; without an
unlocked source only SRD text is shown.
