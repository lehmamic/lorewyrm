using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Statblocks;

internal sealed class StatblockRuleSet(
    CharacterRuleSession session, Campaign campaign, RulePlugin plugin, StatblockDefinition definition)
{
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

    public Task<string> ReadAsync(EntryReading entry, string locale, CancellationToken cancellationToken) =>
        ReadAsync(entry, [], locale, cancellationToken);

    // A plugin only gets picks it offers, so they are settled first.
    public async Task<string> ReadAsync(
        EntryReading entry, IReadOnlyList<NpcStatblockPick> picks, string locale, CancellationToken cancellationToken)
    {
        if (picks.Count > 0)
        {
            picks = (await SettleChoicesAsync(entry, picks, locale, cancellationToken)).Choices;
        }

        var result = await InvokeAsync(
            PluginOperation.ReadStatblock,
            (RulePluginSchemas.StatblockReadRequest, ReadRequest(entry, picks, locale)),
            RulePluginSchemas.StatblockData,
            locale,
            cancellationToken);
        definition.EnsureValid(result);
        return result.GetRawText();
    }

    public Task<SettledStatblockChoices> SettleChoicesAsync(
        EntryReading entry, IReadOnlyList<NpcStatblockPick> picks, string locale, CancellationToken cancellationToken) =>
        StatblockPicks.SettleAsync(
            async made => Offered(await InvokeAsync(
                PluginOperation.StatblockChoices,
                (RulePluginSchemas.StatblockReadRequest, ReadRequest(entry, made, locale)),
                RulePluginSchemas.StatblockChoices,
                locale,
                cancellationToken)),
            picks);

    private static JsonObject ReadRequest(EntryReading entry, IReadOnlyList<NpcStatblockPick> picks, string locale)
    {
        var request = new JsonObject { ["name"] = entry.NameIn(locale) };
        if (entry.Description?.Resolve(locale, entry.OriginalLanguage).Text is { } description)
        {
            request["description"] = description;
        }

        if (entry.Rules.Data is { } data)
        {
            request["data"] = JsonNode.Parse(data);
        }

        if (picks.Count > 0)
        {
            request["choices"] = new JsonObject(picks.Select(pick => KeyValuePair.Create<string, JsonNode?>(
                pick.Choice,
                new JsonObject
                {
                    ["options"] = new JsonArray([.. pick.Options.Select(option => (JsonNode)JsonValue.Create(option))]),
                })));
        }

        return request;
    }

    private static IReadOnlyList<OfferedStatblockChoice> Offered(JsonElement choices) =>
    [
        .. choices.EnumerateArray().Select(choice => new OfferedStatblockChoice(
            choice.GetProperty("id").GetString()!,
            choice.GetProperty("count").GetInt32(),
            [.. choice.GetProperty("options").EnumerateArray().Select(option => option.GetProperty("id").GetString()!)])),
    ];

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
        (await session.InvokeAsync(
            operation,
            (input.Definition, JsonSerializer.SerializeToElement(input.Value)),
            outputDefinition,
            seed: 0,
            locale,
            cancellationToken)).Result;
}
