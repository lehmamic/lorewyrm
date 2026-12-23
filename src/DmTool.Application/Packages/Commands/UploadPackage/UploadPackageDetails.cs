using DmTool.Application.Compendium.Commands.ImportContentPack;

namespace DmTool.Application.Packages.Commands.UploadPackage;

public sealed record UploadPackageDetails(int GoldenCases, IReadOnlyList<ImportContentPackResponse> ContentPacks);
