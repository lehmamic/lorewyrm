using DmTool.Domain.Compendium;

namespace DmTool.Infrastructure.Persistence.Sessions;

internal sealed record FighterConditionDocument(CompendiumEntryId EntryId, int Level);
