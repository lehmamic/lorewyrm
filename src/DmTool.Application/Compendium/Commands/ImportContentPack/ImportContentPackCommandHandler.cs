using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Compendium.Commands.ImportContentPack;

[AllowWithoutResourceAuthorization("Only the server sends it at start, for the packs in its own folder; no user reaches this command.")]
public sealed class ImportContentPackCommandHandler(ContentPackImporter importer, ContentPackWriteLock writeLock)
    : ICommandHandler<ImportContentPackCommand, ImportContentPackResponse>
{
    public async ValueTask<ImportContentPackResponse> Handle(
        ImportContentPackCommand command, CancellationToken cancellationToken)
    {
        using var held = await writeLock.AcquireAsync(cancellationToken);
        var import = await importer.PrepareAsync(command, rules: null, cancellationToken);
        await importer.ApplyAsync(import, cancellationToken);

        return import.Response;
    }
}
