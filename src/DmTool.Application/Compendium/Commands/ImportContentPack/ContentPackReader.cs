using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using DmTool.Application.Abstractions.Images;
using DmTool.Application.Images;
using DmTool.Application.RulePlugins;
using DmTool.Domain;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;
using NodaTime;

namespace DmTool.Application.Compendium.Commands.ImportContentPack;

internal sealed class ContentPackReader
{
    private readonly ImportContentPackCommand _command;
    private readonly Instant _now;
    private readonly List<string> _problems = [];
    private readonly Dictionary<ImageId, StoredImage> _images = [];
    private readonly Dictionary<string, string> _imageHashes = new(StringComparer.Ordinal);

    private ContentPackReader(ImportContentPackCommand command, Instant now)
    {
        _command = command;
        _now = now;
    }

    public static ParsedContentPack Read(ImportContentPackCommand command, Instant now) =>
        new ContentPackReader(command, now).Read();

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

        if (RuleSystemCatalog.Find(systemId) is null)
        {
            _problems.Add($"the rule system '{systemId}' is not in the catalog");
        }

        var sources = ReadSources(manifest);
        var entries = ReadEntries(root.Value.GetProperty("entries"), packId, systemId, originalLanguage, languages, sources);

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
            PackHash(),
            entries.Count,
            _now);

        return new ParsedContentPack(pack, entries, _images);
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

    private Dictionary<string, ContentSource> ReadSources(JsonElement manifest)
    {
        var sources = new Dictionary<string, ContentSource>(StringComparer.Ordinal);
        foreach (var element in manifest.GetProperty("sources").EnumerateArray())
        {
            var source = new ContentSource(
                element.GetProperty("id").GetString()!,
                element.GetProperty("kind").GetString() == "book" ? SourceKind.Book : SourceKind.Srd,
                Text(element.GetProperty("name")),
                element.GetProperty("license").GetString()!,
                Optional(element, "attribution")?.GetString());

            if (!sources.TryAdd(source.Id, source))
            {
                _problems.Add($"the source {source.Id} is declared twice");
            }
        }

        return sources;
    }

    private List<CompendiumEntry> ReadEntries(
        JsonElement entries,
        ContentPackId packId,
        RuleSystemId systemId,
        string originalLanguage,
        IReadOnlyList<string> languages,
        IReadOnlyDictionary<string, ContentSource> sources)
    {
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

            var untranslated = Optional(element, "untranslated") is { } list
                ? list.EnumerateArray().Select(language => language.GetString()!).ToArray()
                : [];
            var name = Text(element.GetProperty("name"));
            var description = Optional(element, "description") is { } text ? Text(text) : null;
            CheckLanguages(id, name, description, languages.Except(untranslated, StringComparer.Ordinal));

            var entrySources = ReadEntrySources(id, element, sources);
            var variants = ReadVariants(id, element, sources);
            var (image, imageHash) = ReadImage(id, element);

            if (_problems.Count > problemsBefore)
            {
                continue;
            }

            try
            {
                result.Add(new CompendiumEntry(
                    entryId,
                    packId,
                    name,
                    description,
                    originalLanguage,
                    Optional(element, "tags") is { } tags ? [.. tags.EnumerateArray().Select(tag => tag.GetString()!)] : [],
                    entrySources,
                    variants,
                    image,
                    untranslated,
                    new EntryRules(
                        Raw(element, "data"),
                        Raw(element, "choices"),
                        Raw(element, "grants"),
                        Raw(element, "rolls"),
                        Raw(element, "progression"),
                        Raw(element, "prerequisites"),
                        Raw(element, "params"),
                        Raw(element, "capacity")),
                    Optional(element, "schemaVersion")?.GetInt32() ?? CompendiumEntry.CurrentSchemaVersion,
                    Hash(
                    [
                        element.GetRawText(),
                        imageHash ?? string.Empty,
                        originalLanguage,
                        .. entrySources.Select(source => $"{source.Source}={source.Kind}"),
                        .. variants.Select(variant => $"{variant.Source}={variant.Kind}"),
                    ]),
                    null));
            }
            catch (DomainException exception)
            {
                _problems.Add($"{id}: {exception.Message}");
            }
        }

        return result;
    }

    private void CheckLanguages(string id, LocalizedText name, LocalizedText? description, IEnumerable<string> required)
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
                    Text(item.GetProperty("description"))));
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

        var file = image.GetProperty("file").GetString()!;
        if (!_command.Images.TryGetValue(file, out var data))
        {
            _problems.Add($"{id}: the image {file} is missing in the images folder");
            return (null, null);
        }

        var contentType = Path.GetExtension(file) switch
        {
            ".png" => ImageFormat.Png,
            ".webp" => ImageFormat.Webp,
            _ => ImageFormat.Jpeg,
        };

        try
        {
            ImageFormat.EnsureValid(contentType, data);
        }
        catch (DomainException exception)
        {
            _problems.Add($"{id}: the image {file} is invalid ({exception.Message})");
            return (null, null);
        }

        var hash = Convert.ToHexStringLower(SHA256.HashData(data));
        _imageHashes[file] = hash;
        var imageId = ImageId.From(DeterministicGuid(hash));
        _images.TryAdd(imageId, new StoredImage(imageId, contentType, data, null, _now));

        return (
            new EntryImage(
                imageId,
                Optional(image, "alt") is { } alt ? Text(alt) : null,
                Optional(image, "credit")?.GetString()),
            hash);
    }

    private string PackHash() =>
        Hash(
            [
                _command.Pack,
                .. _imageHashes.OrderBy(image => image.Key, StringComparer.Ordinal)
                    .Select(image => $"{image.Key}={image.Value}"),
            ]);

    private ContentPackRejectedException Rejected() => new(_problems);

    private static Guid DeterministicGuid(string hash)
    {
        var bytes = Convert.FromHexString(hash[..32]);
        bytes[7] = (byte)((bytes[7] & 0x0F) | 0x80);
        bytes[8] = (byte)((bytes[8] & 0x3F) | 0x80);
        return new Guid(bytes, bigEndian: true);
    }

    private static string Hash(params string[] parts) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(string.Join('\0', parts))));

    private static LocalizedText Text(JsonElement element) =>
        new(element.EnumerateObject().ToDictionary(
            property => property.Name, property => property.Value.GetString()!, StringComparer.Ordinal));

    private static JsonElement? Optional(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value) ? value : null;

    private static string? Raw(JsonElement element, string property) => Optional(element, property)?.GetRawText();
}
