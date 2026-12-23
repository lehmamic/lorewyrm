using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Statblocks;

internal sealed class StatblockRuleSet(
    IRuleEngine engine, Campaign campaign, RulePlugin plugin, StatblockDefinition definition)
{
    private readonly PluginPackEntrySource _entries = PluginPackEntrySource.Of(plugin);

    public PluginVersion PluginVersion => plugin.Manifest.Version;

    public string DefaultData() => definition.DefaultData();

    public string Normalize(string data)
    {
        var parsed = Parse(data);
        var errors = RulePluginSchemas.Errors(RulePluginSchemas.StatblockData, parsed);
        if (errors.Count > 0)
        {
            throw new InvalidInputException($"The stat block is not valid: {string.Join("; ", errors)}.");
        }

        definition.EnsureValid(parsed);
        return parsed.GetRawText();
    }

    public void EnsureUsable(CompendiumEntry entry)
    {
        if (entry.SystemId != campaign.RuleSystemId)
        {
            throw new InvalidInputException($"The compendium entry {entry.Id} does not belong to {campaign.RuleSystemId}.");
        }

        if (!definition.EntryTypes.Contains(entry.Type, StringComparer.Ordinal))
        {
            throw new InvalidInputException($"The compendium entry {entry.Id} has no stat block.");
        }
    }

    public async Task<string> ReadAsync(
        CompendiumEntry entry, SourceAccess access, string locale, CancellationToken cancellationToken)
    {
        var text = entry.SelectText(access);
        var request = new JsonObject { ["name"] = text.Name.Resolve(locale, entry.OriginalLanguage).Text };
        if (text.Description?.Resolve(locale, entry.OriginalLanguage).Text is { } description)
        {
            request["description"] = description;
        }

        if (entry.SelectRules(access).Data is { } data)
        {
            request["data"] = JsonNode.Parse(data);
        }

        var result = await InvokeAsync(
            PluginOperation.ReadStatblock,
            (RulePluginSchemas.StatblockReadRequest, request),
            RulePluginSchemas.StatblockData,
            locale,
            cancellationToken);
        definition.EnsureValid(result);
        return result.GetRawText();
    }

    public async Task<string> SummarizeAsync(string data, string locale, CancellationToken cancellationToken) =>
        (await DescribeAsync(data, locale, cancellationToken)).GetProperty("summary").GetString()!;

    public Task<JsonElement> DescribeAsync(string data, string locale, CancellationToken cancellationToken) =>
        InvokeAsync(
            PluginOperation.DescribeStatblock,
            (RulePluginSchemas.StatblockDescribeRequest, new JsonObject { ["data"] = JsonNode.Parse(data) }),
            RulePluginSchemas.StatblockView,
            locale,
            cancellationToken);

    private static JsonElement Parse(string data)
    {
        try
        {
            using var document = JsonDocument.Parse(data);
            return document.RootElement.Clone();
        }
        catch (JsonException exception)
        {
            throw new InvalidInputException($"The stat block is no valid JSON ({exception.Message}).");
        }
    }

    private async Task<JsonElement> InvokeAsync(
        string operation,
        (string Definition, JsonObject Value) input,
        string outputDefinition,
        string locale,
        CancellationToken cancellationToken) =>
        (await engine.InvokeAsync(
            plugin,
            _entries,
            operation,
            (input.Definition, JsonSerializer.SerializeToElement(input.Value)),
            outputDefinition,
            seed: 0,
            locale,
            cancellationToken)).Result;
}
