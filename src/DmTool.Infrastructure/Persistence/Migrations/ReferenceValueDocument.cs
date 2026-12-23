namespace DmTool.Infrastructure.Persistence.Migrations;

internal sealed record ReferenceValueDocument(string Path, string Value, string Fingerprint);
