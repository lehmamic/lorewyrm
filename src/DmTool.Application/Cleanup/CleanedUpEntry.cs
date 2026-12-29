using DmTool.Domain.Compendium;

namespace DmTool.Application.Cleanup;

public sealed record CleanedUpEntry(CompendiumEntryId Id, IReadOnlyList<EntryLayer> Layers) : CleanedUpItem;
