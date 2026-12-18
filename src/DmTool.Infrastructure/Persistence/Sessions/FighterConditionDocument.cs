using DmTool.Domain.Compendium;
using DmTool.Domain.Sessions;

namespace DmTool.Infrastructure.Persistence.Sessions;

internal sealed record FighterConditionDocument(string EntryId, int Level)
{
    public static FighterConditionDocument From(FighterCondition condition) =>
        new(condition.EntryId.Value, condition.Level);

    public FighterCondition ToCondition() => new(CompendiumEntryId.From(EntryId), Level);
}
