using DmTool.Domain.Compendium;

namespace DmTool.Domain.Sessions;

public sealed record FighterCondition(CompendiumEntryId EntryId, int Level);
