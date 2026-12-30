using System.Text;
using System.Text.Json;
using DmTool.Application.Characters;
using DmTool.Domain;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.RulePlugins.Commands.InstallRulePlugin;

internal static class InstallRulePluginValidator
{
    private const int MaxMegabytes = 15;

    public static ValidatedRulePlugin Validate(InstallRulePluginCommand command)
    {
        var errors = new List<string>();
        var manifest = ValidateManifest(command.Manifest, errors);

        if (string.IsNullOrWhiteSpace(command.Script))
        {
            errors.Add("the script is empty");
        }

        if (SizeOf(command) > MaxMegabytes * 1024L * 1024L)
        {
            errors.Add($"manifest, script and pack together are larger than {MaxMegabytes} MB");
        }

        var hasReadablePack = manifest is not null && ValidatePack(command.Pack, manifest.SystemId, errors);
        if (hasReadablePack && manifest!.MaxStartLevel > 1 && !HasLevelUp(command.Pack))
        {
            errors.Add("maxStartLevel needs a workflow of the kind advance, the creation goes through its level-ups");
        }

        return new ValidatedRulePlugin(
            manifest,
            hasReadablePack && !string.IsNullOrWhiteSpace(command.Script) && HostApiVersions.Compatibility.IsSupported(manifest!.Api),
            errors);
    }

    private static bool HasLevelUp(string pack) =>
        PluginWorkflow.AllOf(pack).Any(workflow => workflow.Kind == PluginWorkflow.Advance);

    private static long SizeOf(InstallRulePluginCommand command) =>
        (long)Encoding.UTF8.GetByteCount(command.Manifest)
        + Encoding.UTF8.GetByteCount(command.Script)
        + Encoding.UTF8.GetByteCount(command.Pack);

    private static PluginManifest? ValidateManifest(string text, List<string> errors)
    {
        if (Parse(text, "manifest", errors) is not { } root)
        {
            return null;
        }

        var schemaErrors = RulePluginSchemas.Errors(RulePluginSchemas.PluginManifest, root);
        if (schemaErrors.Count > 0)
        {
            errors.AddRange(schemaErrors.Select(error => $"manifest {error}"));
            return null;
        }

        var systemId = RuleSystemId.From(root.GetProperty("id").GetString()!);
        var api = ApiVersion.TryFrom(root.GetProperty("api").GetString()!);
        var version = PluginVersion.TryFrom(root.GetProperty("version").GetString()!);

        if (!api.IsSuccess)
        {
            errors.Add(api.Error.ErrorMessage);
        }
        else if (!HostApiVersions.Compatibility.IsSupported(api.ValueObject))
        {
            errors.Add(
                $"host API {api.ValueObject} is not supported (supported: {string.Join(", ", HostApiVersions.Supported)})");
        }

        if (!version.IsSuccess)
        {
            errors.Add(version.Error.ErrorMessage);
        }

        if (!api.IsSuccess || !version.IsSuccess)
        {
            return null;
        }

        try
        {
            return PluginManifest.Create(
                systemId,
                version.ValueObject,
                api.ValueObject,
                root.GetProperty("name").EnumerateObject()
                    .ToDictionary(property => property.Name, property => property.Value.GetString()!, StringComparer.Ordinal),
                [.. root.GetProperty("languages").EnumerateArray().Select(language => language.GetString()!)],
                root.GetProperty("license").GetString()!,
                root.TryGetProperty("maxStartLevel", out var maxStartLevel) ? maxStartLevel.GetInt32() : 1);
        }
        catch (DomainException exception)
        {
            errors.Add(exception.Message);
            return null;
        }
    }

    private static bool ValidatePack(string text, RuleSystemId systemId, List<string> errors)
    {
        if (Parse(text, "pack", errors) is not { } root)
        {
            return false;
        }

        var schemaErrors = RulePluginSchemas.Errors(RulePluginSchemas.PluginPack, root);
        if (schemaErrors.Count > 0)
        {
            errors.AddRange(schemaErrors.Select(error => $"pack {error}"));
            return false;
        }

        errors.AddRange(PluginPackReferences.Errors(root));
        errors.AddRange(PluginThemeReader.ContrastErrors(root));

        var ids = root.GetProperty("entries").EnumerateArray().Select(entry => entry.GetProperty("id").GetString()!).ToArray();
        var prefix = $"{systemId.Value}:";

        var foreign = ids.Where(id => !id.StartsWith(prefix, StringComparison.Ordinal)).ToArray();
        if (foreign.Length > 0)
        {
            errors.Add($"entry ids must start with {prefix} ({string.Join(", ", foreign)})");
        }

        var duplicates = ids.GroupBy(id => id, StringComparer.Ordinal).Where(group => group.Count() > 1).Select(group => group.Key).ToArray();
        if (duplicates.Length > 0)
        {
            errors.Add($"duplicate entry ids ({string.Join(", ", duplicates)})");
        }

        return true;
    }

    private static JsonElement? Parse(string text, string what, List<string> errors)
    {
        try
        {
            using var document = JsonDocument.Parse(text);
            return document.RootElement.Clone();
        }
        catch (JsonException exception)
        {
            errors.Add($"the {what} is no valid JSON ({exception.Message})");
            return null;
        }
    }
}
