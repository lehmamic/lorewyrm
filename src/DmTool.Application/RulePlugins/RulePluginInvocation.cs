using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Domain;
using DmTool.Domain.Campaigns;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.RulePlugins;

internal static class RulePluginInvocation
{
    public static async Task<RuleResultResponse> InvokeAsync(
        this IRuleEngine engine,
        Campaign campaign,
        RulePlugin? plugin,
        string operation,
        (string Definition, JsonElement Value) input,
        string outputDefinition,
        int seed,
        string locale,
        CancellationToken cancellationToken)
    {
        if (plugin is null)
        {
            throw new DomainException(
                $"No rule plugin for {campaign.RuleSystemId} (major version {campaign.RuleSystemMajor}) is installed.");
        }

        var inputErrors = RulePluginSchemas.Errors(input.Definition, input.Value);
        if (inputErrors.Count > 0)
        {
            throw new DomainException($"The {input.Definition} is not valid: {string.Join("; ", inputErrors)}.");
        }

        var script = plugin.ToScript();
        var result = await engine.InvokeAsync(
            script, PluginPackEntrySource.Parse(plugin.Pack), operation, input.Value, seed, locale, cancellationToken);

        var outputErrors = RulePluginSchemas.Errors(outputDefinition, result);
        return outputErrors.Count == 0
            ? new RuleResultResponse(script.Id, script.Version, result)
            : throw new RuleEngineException(
                RuleEngineFailure.ScriptError,
                script.Id,
                operation,
                $"INVALID_RESULT: the result is no {outputDefinition}: {string.Join("; ", outputErrors)}");
    }

    public static void EnsureSameSystem(this Campaign campaign, JsonElement character)
    {
        if (character.ValueKind == JsonValueKind.Object
            && character.TryGetProperty("systemId", out var systemId)
            && systemId.GetString() != campaign.RuleSystemId.Value)
        {
            throw new DomainException($"The character belongs to {systemId.GetString()}, not to {campaign.RuleSystemId}.");
        }
    }
}
