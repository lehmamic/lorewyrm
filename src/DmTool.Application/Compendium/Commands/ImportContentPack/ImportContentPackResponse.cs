using System.Text.Json.Serialization;

namespace DmTool.Application.Compendium.Commands.ImportContentPack;

public sealed record ImportContentPackResponse(
    string PackId,
    string Version,
    ImportStatus Status,
    int Added,
    int Changed,
    int Unchanged,
    int Removed,
    int SectionsChanged = 0,
    int SectionsRemoved = 0)
{
    public IReadOnlyList<string> ExtendedIds { get; init; } = [];

    public IReadOnlyList<string> Warnings { get; init; } = [];

    public IReadOnlyList<RuleConflictResponse> RuleConflicts { get; init; } = [];

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public PackOverviewResponse? Overview { get; init; }

    public ImportContentPackResponse Warned(IReadOnlyList<string> warnings) => this with { Warnings = [.. Warnings, .. warnings] };
}
