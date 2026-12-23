using DmTool.Application.Compendium.Commands.ImportContentPack;

namespace DmTool.Application.Packages.Commands.UploadPackage;

public sealed record UploadPackageResponse(
    PackageKind Kind,
    string Id,
    string Version,
    ImportStatus Status,
    IReadOnlyList<string> Warnings,
    UploadPackageDetails Details);
