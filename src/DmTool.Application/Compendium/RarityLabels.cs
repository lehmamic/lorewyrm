using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Compendium;

internal sealed class RarityLabels(IReadOnlyDictionary<RuleSystemId, RarityDefinition> definitions, string locale)
{
    public EntryRarityResponse? Of(EntryReading entry) =>
        definitions.GetValueOrDefault(entry.SystemId)?.Find(entry.Rules.Data) is { } rarity
            ? new EntryRarityResponse(rarity.Level, rarity.Name.Resolve(locale, LocalizedText.Fallback).Text)
            : null;
}
