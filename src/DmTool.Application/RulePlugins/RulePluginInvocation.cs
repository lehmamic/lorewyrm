using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Exceptions;
using DmTool.Domain.Campaigns;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.RulePlugins;

internal static class RulePluginInvocation
{
    public static Task<RuleResultResponse> InvokeAsync(
        this IRuleEngine engine,
        Campaign campaign,
        RulePlugin? plugin,
        string operation,
        (string Definition, JsonElement Value) input,
        string outputDefinition,
        int seed,
        string locale,
        CancellationToken cancellationToken) =>
        engine.InvokeAsync(
            (campaign.RuleSystemId, campaign.RuleSystemMajor),
            plugin,
            operation,
            input,
            outputDefinition,
            seed,
            locale,
            cancellationToken);

    public static Task<RuleResultResponse> InvokeAsync(
        this IRuleEngine engine,
        (RuleSystemId SystemId, int Major) system,
        RulePlugin? plugin,
        string operation,
        (string Definition, JsonElement Value) input,
        string outputDefinition,
        int seed,
        string locale,
        CancellationToken cancellationToken) =>
        plugin is null
            ? throw new RulePluginMissingException(system.SystemId, system.Major)
            : engine.InvokeAsync(
                plugin,
                PluginPackEntrySource.Parse(plugin.Pack),
                operation,
                input,
                outputDefinition,
                seed,
                locale,
                cancellationToken);

    public static async Task<RuleResultResponse> InvokeAsync(
        this IRuleEngine engine,
        RulePlugin plugin,
        IRuleEntrySource entries,
        string operation,
        (string Definition, JsonElement Value) input,
        string outputDefinition,
        int seed,
        string locale,
        CancellationToken cancellationToken)
    {
        var inputErrors = RulePluginSchemas.Errors(input.Definition, input.Value);
        if (inputErrors.Count > 0)
        {
            throw new InvalidInputException($"The {input.Definition} is not valid: {string.Join("; ", inputErrors)}.");
        }

        var script = plugin.ToScript();
        var result = await engine.InvokeAsync(
            script, entries, operation, input.Value, seed, locale, cancellationToken);

        var outputErrors = RulePluginSchemas.Errors(outputDefinition, result);
        return outputErrors.Count == 0
            ? new RuleResultResponse(script.Id, script.Version, result)
            : throw new RuleEngineException(
                RuleEngineFailure.ScriptError,
                script.Id,
                operation,
                $"INVALID_RESULT: the result is no {outputDefinition}: {string.Join("; ", outputErrors)}");
    }

    public static void EnsureSameSystem(this Campaign campaign, JsonElement character) =>
        campaign.RuleSystemId.EnsureSameSystem(character);

    public static void EnsureSameSystem(this RuleSystemId system, JsonElement character)
    {
        if (character.ValueKind == JsonValueKind.Object
            && character.TryGetProperty("systemId", out var systemId)
            && systemId.GetString() != system.Value)
        {
            throw new InvalidInputException($"The character belongs to {systemId.GetString()}, not to {system}.");
        }
    }
}
