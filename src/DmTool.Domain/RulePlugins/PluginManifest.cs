using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Domain.RulePlugins;

public sealed record PluginManifest(
    RuleSystemId SystemId,
    PluginVersion Version,
    ApiVersion Api,
    IReadOnlyDictionary<string, string> Name,
    IReadOnlyList<string> Languages,
    string License,
    int MaxStartLevel = 1)
{
    public static readonly IReadOnlyList<string> RequiredLanguages = ["en", "de"];

    public static PluginManifest Create(
        RuleSystemId systemId,
        PluginVersion version,
        ApiVersion api,
        IReadOnlyDictionary<string, string> name,
        IReadOnlyList<string> languages,
        string license,
        int maxStartLevel = 1)
    {
        if (!name.TryGetValue("en", out var english) || string.IsNullOrWhiteSpace(english))
        {
            throw new DomainException("A plugin needs an English name.");
        }

        var missing = RequiredLanguages.Where(language => !languages.Contains(language)).ToArray();
        if (missing.Length > 0)
        {
            throw new DomainException($"A plugin must support the languages {string.Join(", ", missing)}.");
        }

        if (string.IsNullOrWhiteSpace(license))
        {
            throw new DomainException("A plugin needs a license (an SPDX id or 'proprietary').");
        }

        return new PluginManifest(systemId, version, api, name, languages, license.Trim(), maxStartLevel);
    }

    public string NameIn(string locale) => new LocalizedText(Name).Resolve(locale, LocalizedText.Fallback).Text;
}
