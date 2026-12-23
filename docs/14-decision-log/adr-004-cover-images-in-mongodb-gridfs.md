# ADR-004: Store images in MongoDB GridFS

## Status

Accepted

## Context

Worlds and campaigns have cover images, maps follow later. An image may be read only by members of the world or campaign that uses it.
The stack has one MongoDB (Atlas M0 with 512 MB in production) and no object storage, and we do not want to manage a
second service and its secret yet.

## Decision

We will store images in a GridFS bucket of the same MongoDB behind the port `IImageStore` and deliver them through the API.

## Consequences

- There is no new service, secret or cost, and images work the same locally, in tests and in production.
- Images count against the 512 MB of the database. The client scales them down before the upload.
- Every image read goes through the API, which checks the access.
- Larger files such as maps may need object storage. That replaces the adapter of `IImageStore`.
