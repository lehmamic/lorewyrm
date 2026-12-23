using DmTool.Application.Authorization;
using DmTool.Application.Migrations;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using Mediator;

namespace DmTool.Application.Compendium.Commands.ImportContentPack;

[AllowWithoutResourceAuthorization("Only the server sends it at start, for the packs in its own folder; no user reaches this command.")]
public sealed class ImportContentPackCommandHandler(
    ContentPackImporter importer, ContentPackWriteLock writeLock, MigrationRuns migrationRuns)
    : ICommandHandler<ImportContentPackCommand, ImportContentPackResponse>
{
    public async ValueTask<ImportContentPackResponse> Handle(
        ImportContentPackCommand command, CancellationToken cancellationToken)
    {
        using var held = await writeLock.AcquireAsync(cancellationToken);
        var import = await importer.PrepareAsync(command, rules: null, cancellationToken);
        var findings = import.IsOfRetiredPack
            ? ReplacementFindings.None
            : await importer.CheckReplacementsAsync(
                import.Parsed.Pack.SystemId,
                [.. import.ReplacementEntries],
                new HashSet<ContentPackId> { import.Parsed.Pack.Id },
                includeInstalledPlugin: true,
                cancellationToken);
        if (findings.Problems.Count > 0)
        {
            throw new ContentPackRejectedException(findings.Problems);
        }

        await importer.ApplyAsync(import, cancellationToken);
        await migrationRuns.EnsureForReplacementsAsync(
            import.Parsed.Pack.SystemId,
            new ReplacementCause(import.Parsed.Pack.Id.Value, import.Parsed.Pack.Version),
            cancellationToken);

        return import.Response.Warned(findings.Warnings);
    }
}
