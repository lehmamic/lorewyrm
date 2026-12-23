using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using Mediator;

namespace DmTool.Application.Compendium.Commands.UploadContentPack;

public sealed class UploadContentPackCommandHandler(
    IAuthorizationPolicy policy,
    IContentPackArchiveReader archives,
    ISender sender)
    : ICommandHandler<UploadContentPackCommand, ImportContentPackResponse>
{
    private static readonly SemaphoreSlim OneAtATime = new(1, 1);

    public async ValueTask<ImportContentPackResponse> Handle(
        UploadContentPackCommand command, CancellationToken cancellationToken)
    {
        policy.EnsurePackagePublisher();

        await OneAtATime.WaitAsync(cancellationToken);
        try
        {
            var bundle = await archives.ReadAsync(command.Archive, cancellationToken);

            return await sender.Send(new ImportContentPackCommand(bundle.Pack, bundle.Images), cancellationToken);
        }
        finally
        {
            OneAtATime.Release();
        }
    }
}
