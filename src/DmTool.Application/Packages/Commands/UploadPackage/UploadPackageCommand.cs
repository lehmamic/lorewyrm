using Mediator;

namespace DmTool.Application.Packages.Commands.UploadPackage;

public sealed record UploadPackageCommand(Stream Archive, bool DryRun = false, bool ContentPacksOnly = false)
    : ICommand<UploadPackageResponse>;
