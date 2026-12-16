# ADR-004: Cover images in MongoDB GridFS

## Context

Worlds and campaigns get an optional cover image, later maps follow. The brainstorming left open where images live.
The stack has one MongoDB (Atlas M0 with 512 MB in production, Aspire locally), no object storage and no second
secret we want to manage yet. The web app reaches the API through the BFF with a cookie, the Studio through IPC with a
bearer token held in `main`; an image must be readable by members of the world or campaign that uses it and by no one
else.

## Decision

We will store images in a GridFS bucket `images` in the same MongoDB, behind the port `IImageStore`.

- The client scales a picked file down before the upload (longest edge 1600 px, WebP or JPEG, quality ~0.82), so a
  cover is about 150–400 KB. The server accepts only JPEG, PNG and WebP, checks the magic bytes and rejects more
  than 2 MB.
- Upload is the GraphQL mutation `uploadImage(contentType, data: Base64String)`. Base64 over JSON works through the
  BFF and the Studio's `studio:graphql` IPC alike, without a second (multipart) transport. It returns an image id that
  a world or campaign then references in its appearance; only the uploader may reference a new image.
- Delivery is `GET /images/{id}` (authorized, `Cache-Control: private, max-age=31536000, immutable`; a new cover is a
  new id). `GetImageQuery` allows the uploader and members of a world or campaign that uses the image (members of a
  campaign also see the cover of its world).
- The web app loads `/images/{id}` with the session cookie. The Studio registers the privileged protocol
  `lorewyrm-image://{id}` in `main`, which fetches the image with the bearer token; the renderer CSP allows only
  that scheme besides `'self'`. Shared code builds the URL through `ImageUrlProvider`.

## Status

Accepted

## Consequences

- No new service, secret or cost; works the same locally, in tests (Testcontainers) and in production.
- Images count against the Atlas storage: with ~300 KB per cover, M0 holds well over a thousand covers. Maps, which
  are larger, may move to object storage later by swapping the `IImageStore` adapter.
- Images that were uploaded but never referenced stay in the bucket until a cleanup job exists (follow-up).
- Every image read goes through the API; the immutable cache header keeps repeated loads in the browser cache.
