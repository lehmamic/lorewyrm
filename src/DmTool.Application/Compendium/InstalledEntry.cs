using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

public sealed record InstalledEntry(
    CompendiumEntryId Id, ContentPackId PackId, IReadOnlyList<CompendiumEntryId> Replaces, string? RollTable);
