using System.Text.Json;

namespace DmTool.Application.Abstractions.RuleEngine;

public sealed class DictionaryRuleEntrySource(IReadOnlyDictionary<string, JsonElement> entries) : IRuleEntrySource
{
    public JsonElement? Find(string id) => entries.TryGetValue(id, out var entry) ? entry : null;
}
