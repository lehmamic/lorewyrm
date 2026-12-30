using System.Text.Json;
using DmTool.Application.RulePlugins;
using DmTool.Domain;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using NodaTime;
using static DmTool.Application.Compendium.Commands.ImportContentPack.ContentPackJson;

namespace DmTool.Application.Compendium.Commands.ImportContentPack;

internal sealed class ContentPackReader
{
    private static readonly string[] DerivationVersions = ["derivation-2"];

    private readonly ImportContentPackCommand _command;
    private readonly PluginPackRules? _rules;
    private readonly InstalledRuleSystems _ruleSystems;
    private readonly Instant _now;
    private readonly List<string> _problems = [];
    private readonly ContentPackImages _images;

    private ContentPackReader(
        ImportContentPackCommand command, PluginPackRules? rules, InstalledRuleSystems ruleSystems, Instant now)
    {
        _command = command;
        _rules = rules;
        _ruleSystems = ruleSystems;
        _now = now;
        _images = new ContentPackImages(command.Images, now, _problems);
    }

    private PackOrigin Origin => _rules is null ? PackOrigin.ContentPack : PackOrigin.Plugin;

    public static string CurrentDerivation => DerivationVersions[^1];

    public static ParsedContentPack Read(
        ImportContentPackCommand command, PluginPackRules? rules, InstalledRuleSystems ruleSystems, Instant now) =>
        new ContentPackReader(command, rules, ruleSystems, now).Read();

    private ParsedContentPack Read()
    {
        var root = Parse();
        if (root is null)
        {
            throw Rejected();
        }

        var schemaErrors = RulePluginSchemas.Errors(RulePluginSchemas.ContentPack, root.Value);
        if (schemaErrors.Count > 0)
        {
            _problems.AddRange(schemaErrors);
            throw Rejected();
        }

        var manifest = root.Value.GetProperty("manifest");
        var packId = ContentPackId.From(manifest.GetProperty("id").GetString()!);
        var systemId = RuleSystemId.From(manifest.GetProperty("system").GetString()!);
        var originalLanguage = manifest.GetProperty("originalLanguage").GetString()!;
        string[] languages = [.. manifest.GetProperty("languages").EnumerateArray().Select(language => language.GetString()!)];

        if (_rules?.SystemId != systemId && !_ruleSystems.AcceptsContent(systemId))
        {
            _problems.Add(
                $"the rule system '{systemId}' is not known: it is not in the catalog and has no installed plugin");
        }

        var sources = ReadSources(manifest);
        _problems.AddRange(_rules?.Problems(packId, systemId, sources.Values) ?? []);
        var facets = FacetReader.ReadDefinitions(manifest);
        _problems.AddRange(facets
            .GroupBy(facet => (facet.Type, facet.Key))
            .Where(group => group.Count() > 1)
            .Select(group => $"the facet {group.Key.Type}.{group.Key.Key} is declared twice"));
        PluginPackReferences.CheckEntryFacets(manifest, _problems);
        var values = ReadValueLabels(manifest, languages);
        var entries = ReadEntries(
            root.Value.GetProperty("entries"), packId, systemId, originalLanguage, languages, sources, facets);
        PluginPackReferences.CheckContents(root.Value, _problems);
        RollTableChecks.Check(root.Value, _problems);
        var sections = new BookContentReader(packId, systemId, originalLanguage, languages, sources, _images, _problems)
            .Read(root.Value);

        if (_problems.Count > 0)
        {
            throw Rejected();
        }

        var pack = new ContentPack(
            packId,
            systemId,
            manifest.GetProperty("version").GetString()!,
            originalLanguage,
            languages,
            [.. sources.Values],
            PackHash(CurrentDerivation),
            entries.Count,
            _now,
            facets,
            Origin,
            values: values);

        return new ParsedContentPack(pack, entries, sections, _images.Stored, [.. DerivationVersions.Select(PackHash)]);
    }

    private JsonElement? Parse()
    {
        try
        {
            using var document = JsonDocument.Parse(_command.Pack);
            return document.RootElement.Clone();
        }
        catch (JsonException exception)
        {
            _problems.Add($"pack.json is no valid JSON ({exception.Message})");
            return null;
        }
    }

    private List<ValueLabel> ReadValueLabels(JsonElement manifest, IReadOnlyList<string> languages)
    {
        var result = new List<ValueLabel>();
        if (Optional(manifest, "values") is not { } values)
        {
            return result;
        }

        foreach (var value in values.EnumerateObject())
        {
            var label = value.Value.GetProperty("label");
            var missing = languages
                .Where(language => string.IsNullOrWhiteSpace(Optional(label, language)?.GetString()))
                .ToList();
            _problems.AddRange(missing.Select(language => $"the value {value.Name}: the name has no '{language}' text"));
            if (missing.Count == 0)
            {
                result.Add(new ValueLabel(value.Name, Text(label)));
            }
        }

        return result;
    }

    private Dictionary<string, ContentSource> ReadSources(JsonElement manifest)
    {
        var sources = new Dictionary<string, ContentSource>(StringComparer.Ordinal);
        foreach (var element in manifest.GetProperty("sources").EnumerateArray())
        {
            var id = element.GetProperty("id").GetString()!;
            var source = new ContentSource(
                id,
                element.GetProperty("kind").GetString() == "book" ? SourceKind.Book : SourceKind.Srd,
                Text(element.GetProperty("name")),
                element.GetProperty("license").GetString()!,
                Optional(element, "attribution")?.GetString(),
                ReadPublished(element),
                Optional(element, "cover") is { } cover ? _images.Read($"the source {id}", cover.GetString()!)?.Id : null);

            if (!sources.TryAdd(source.Id, source))
            {
                _problems.Add($"the source {source.Id} is declared twice");
            }
        }

        return sources;
    }

    private PublicationDate? ReadPublished(JsonElement source)
    {
        if (Optional(source, "published")?.GetString() is not { } text)
        {
            return null;
        }

        if (PublicationDate.TryFrom(text, out var date))
        {
            return date;
        }

        _problems.Add($"the source {String(source, "id")}: published '{text}' is no date");
        return null;
    }

    private List<CompendiumEntry> ReadEntries(
        JsonElement entries,
        ContentPackId packId,
        RuleSystemId systemId,
        string originalLanguage,
        IReadOnlyList<string> languages,
        IReadOnlyDictionary<string, ContentSource> sources,
        IReadOnlyList<FacetDefinition> ownDefinitions)
    {
        var definitions = PluginFacets.Of(_ruleSystems.ActiveOf(systemId)).With(ownDefinitions);
        var result = new List<CompendiumEntry>();
        var seen = new HashSet<string>(StringComparer.Ordinal);

        foreach (var element in entries.EnumerateArray())
        {
            var id = element.GetProperty("id").GetString()!;
            var problemsBefore = _problems.Count;

            if (!seen.Add(id))
            {
                _problems.Add($"{id}: the id is used twice");
            }

            var entryId = CompendiumEntryId.From(id);
            if (entryId.SystemId != systemId)
            {
                _problems.Add($"{id}: the id must start with {systemId}:");
            }

            if (entryId.Type != element.GetProperty("type").GetString())
            {
                _problems.Add($"{id}: the id must contain the type {element.GetProperty("type").GetString()}");
            }

            var untranslated = Strings(element, "untranslated");
            var name = Text(element.GetProperty("name"));
            var description = Optional(element, "description") is { } text ? Text(text) : null;
            var summary = Optional(element, "summary") is { } brief ? Text(brief) : null;
            CheckLanguages(id, name, description, summary, languages.Except(untranslated, StringComparer.Ordinal));

            var entrySources = ReadEntrySources(id, element, sources);
            var variants = ReadVariants(id, element, sources);
            var (image, imageHash) = ReadImage(id, element);
            var data = Raw(element, "data");
            var ownFacets = FacetReader.ReadValues(entryId, data, ownDefinitions);
            _problems.AddRange(ownFacets.UnreadableKeys.Distinct(StringComparer.Ordinal).Select(key =>
                EntryTypeOf(ownDefinitions, entryId.Type, key) is { } named
                    ? $"{id}: data.{key} is a facet of entries and must name a {named} by its id or slug, or a list of them"
                    : $"{id}: data.{key} is a facet and must be text, a number, a boolean or a list of them"));

            if (_problems.Count > problemsBefore)
            {
                continue;
            }

            try
            {
                var layer = new EntryLayer(
                    packId,
                    Origin,
                    _now,
                    name,
                    description,
                    originalLanguage,
                    Strings(element, "tags"),
                    entrySources,
                    variants,
                    image,
                    untranslated,
                    new EntryRules(
                        data,
                        Raw(element, "choices"),
                        Raw(element, "grants"),
                        Raw(element, "rolls"),
                        Raw(element, "progression"),
                        Raw(element, "prerequisites"),
                        Raw(element, "params"),
                        Raw(element, "capacity"),
                        Raw(element, "contents"),
                        Raw(element, "rollTable")),
                    FacetReader.ReadValues(entryId, data, definitions).Facets,
                    Optional(element, "schemaVersion")?.GetInt32() ?? CompendiumEntry.CurrentSchemaVersion,
                    Hash(
                    [
                        CurrentDerivation,
                        element.GetRawText(),
                        imageHash ?? string.Empty,
                        originalLanguage,
                        .. entrySources.Select(source => $"{source.Source}={source.Kind}"),
                        .. variants.Select(variant => $"{variant.Source}={variant.Kind}"),
                        .. ownFacets.Facets.Select(facet => $"{facet.Key}={facet.Value}"),
                    ]),
                    RemovedAt: null)
                {
                    Summary = summary,
                    Forms = ReadForms(element),
                    IsUnlisted = Optional(element, "unlisted")?.GetBoolean() ?? false,
                    Omits = Strings(element, "omits"),
                    Replaces = [.. Strings(element, "replaces").Select(CompendiumEntryId.From)],
                };
                result.Add(new CompendiumEntry(entryId, [layer]));
            }
            catch (DomainException exception)
            {
                _problems.Add($"{id}: {exception.Message}");
            }
        }

        return result;
    }

    private static string? EntryTypeOf(IEnumerable<FacetDefinition> definitions, string type, string key) =>
        definitions.FirstOrDefault(definition => definition.Type == type && definition.Key == key)?.EntryType;

    private void CheckLanguages(
        string id, LocalizedText name, LocalizedText? description, LocalizedText? summary, IEnumerable<string> required)
    {
        foreach (var language in required)
        {
            if (!name.Has(language))
            {
                _problems.Add($"{id}: the name has no '{language}' text (add it or list the language in untranslated)");
            }

            if (description is not null && !description.Has(language))
            {
                _problems.Add($"{id}: the description has no '{language}' text (add it or list the language in untranslated)");
            }

            if (summary is not null && !summary.Has(language))
            {
                _problems.Add($"{id}: the summary has no '{language}' text (add it or list the language in untranslated)");
            }
        }
    }

    private List<EntrySource> ReadEntrySources(
        string id, JsonElement element, IReadOnlyDictionary<string, ContentSource> sources)
    {
        if (Optional(element, "sources") is not { } list)
        {
            _problems.Add($"{id}: an entry of a content pack needs sources");
            return [];
        }

        var result = new List<EntrySource>();
        foreach (var item in list.EnumerateArray())
        {
            if (Declared(id, item, sources) is { } source)
            {
                result.Add(new EntrySource(source.Id, source.Kind, Optional(item, "page")?.GetInt32()));
            }
        }

        return result;
    }

    private List<EntryVariant> ReadVariants(string id, JsonElement element, IReadOnlyDictionary<string, ContentSource> sources)
    {
        var result = new List<EntryVariant>();
        if (Optional(element, "variants") is not { } list)
        {
            return result;
        }

        foreach (var item in list.EnumerateArray())
        {
            if (Declared(id, item, sources) is { } source)
            {
                result.Add(new EntryVariant(
                    source.Id,
                    source.Kind,
                    Optional(item, "name") is { } name ? Text(name) : null,
                    Text(item.GetProperty("description")),
                    Optional(item, "summary") is { } summary ? Text(summary) : null)
                {
                    Forms = ReadForms(item),
                });
            }
        }

        return result;
    }

    private ContentSource? Declared(string id, JsonElement item, IReadOnlyDictionary<string, ContentSource> sources)
    {
        var source = item.GetProperty("source").GetString()!;
        if (sources.TryGetValue(source, out var declared))
        {
            return declared;
        }

        _problems.Add($"{id}: the source {source} is not declared in the manifest");
        return null;
    }

    private (EntryImage? Image, string? Hash) ReadImage(string id, JsonElement element)
    {
        if (Optional(element, "image") is not { } image)
        {
            return (null, null);
        }

        if (_images.Read(id, String(image, "file")) is not { } stored)
        {
            return (null, null);
        }

        return (
            new EntryImage(
                stored.Id,
                Optional(image, "alt") is { } alt ? Text(alt) : null,
                Optional(image, "credit")?.GetString()),
            stored.Hash);
    }

    private string PackHash(string derivation) => Hash([derivation, _command.Pack, .. _images.Hashes]);

    private ContentPackRejectedException Rejected() => new(_problems);
}
