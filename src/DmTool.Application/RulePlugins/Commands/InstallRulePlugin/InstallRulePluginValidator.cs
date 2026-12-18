using System.Text.Json;
using DmTool.Domain;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.RulePlugins.Commands.InstallRulePlugin;

internal static class InstallRulePluginValidator
{
    public static PluginManifest Validate(InstallRulePluginCommand command)
    {
        var errors = new List<string>();
        var manifest = ValidateManifest(command.Manifest, errors);

        if (string.IsNullOrWhiteSpace(command.Script))
        {
            errors.Add("the script is empty");
        }

        if (manifest is not null)
        {
            ValidatePack(command.Pack, manifest.SystemId, errors);
        }

        return errors.Count == 0 && manifest is not null
            ? manifest
            : throw new DomainException($"The rule plugin cannot be installed: {string.Join("; ", errors)}.");
    }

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
        var api = ApiVersion.From(root.GetProperty("api").GetString()!);

        if (RuleSystemCatalog.Find(systemId) is null)
        {
            errors.Add($"the rule system '{systemId}' is not in the catalog");
        }

        if (!HostApiVersions.Compatibility.IsSupported(api))
        {
            errors.Add(
                $"host API {api} is not supported (supported: {string.Join(", ", HostApiVersions.Supported)})");
        }

        try
        {
            return PluginManifest.Create(
                systemId,
                PluginVersion.From(root.GetProperty("version").GetString()!),
                api,
                root.GetProperty("name").EnumerateObject()
                    .ToDictionary(property => property.Name, property => property.Value.GetString()!, StringComparer.Ordinal),
                [.. root.GetProperty("languages").EnumerateArray().Select(language => language.GetString()!)],
                root.GetProperty("license").GetString()!);
        }
        catch (DomainException exception)
        {
            errors.Add(exception.Message);
            return null;
        }
    }

    private static void ValidatePack(string text, RuleSystemId systemId, List<string> errors)
    {
        if (Parse(text, "pack", errors) is not { } root)
        {
            return;
        }

        var schemaErrors = RulePluginSchemas.Errors(RulePluginSchemas.PluginPack, root);
        if (schemaErrors.Count > 0)
        {
            errors.AddRange(schemaErrors.Select(error => $"pack {error}"));
            return;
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
