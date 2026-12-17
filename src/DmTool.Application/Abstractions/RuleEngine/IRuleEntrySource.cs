using System.Text.Json;

namespace DmTool.Application.Abstractions.RuleEngine;

public interface IRuleEntrySource
{
    JsonElement? Find(string id);
}
