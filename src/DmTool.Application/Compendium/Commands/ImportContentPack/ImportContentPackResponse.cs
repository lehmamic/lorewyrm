namespace DmTool.Application.Compendium.Commands.ImportContentPack;

public sealed record ImportContentPackResponse(
    string PackId,
    string Version,
    ImportStatus Status,
    int Added,
    int Changed,
    int Unchanged,
    int Removed);
