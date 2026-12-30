using System.Text.Json.Serialization;
using DmTool.Application.Compendium;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Migrations;

namespace DmTool.Application.Packages.Commands.UploadPackage;

public sealed record UploadPackageDetails(
    int GoldenCases,
    IReadOnlyList<ImportContentPackResponse> ContentPacks,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] MigrationTrialResponse? Migration = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<PackOverviewResponse>? InstalledPacks = null);
