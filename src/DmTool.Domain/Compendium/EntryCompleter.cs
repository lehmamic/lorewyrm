using System.Text;
using System.Text.Json;

namespace DmTool.Domain.Compendium;

internal sealed class EntryCompleter
{
    private readonly EntryView _book;
    private readonly EntryView _srd;
    private readonly HashSet<string> _omits;
    private readonly List<string> _parts = [];

    private EntryCompleter(EntryView book, EntryView srd)
    {
        _book = book;
        _srd = srd;
        _omits = book.Layer.Omits.ToHashSet(StringComparer.Ordinal);
    }

    public static EntryView Complete(EntryView book, EntryView srd) => new EntryCompleter(book, srd).Complete();

    private EntryView Complete()
    {
        var rules = CompleteRules();
        var taken = _parts.ToHashSet(StringComparer.Ordinal);
        bool ComesFromSrd(EntryFacet facet) => taken.Contains(EntryPart.Of(EntryPart.Data, facet.Key));

        return _book with
        {
            Name = CompleteText(EntryPart.Name, _book.Name, _srd.Name)!,
            Description = CompleteText(EntryPart.Description, _book.Description, _srd.Description),
            Summary = CompleteText(EntryPart.Summary, _book.Summary, _srd.Summary),
            Forms = new EntryForms(
                CompleteForms(EntryPart.WordForms, _book.Forms.WordForms, _srd.Forms.WordForms),
                CompleteForms(EntryPart.ListForms, _book.Forms.ListForms, _srd.Forms.ListForms)),
            Tags = Choose(EntryPart.Tags, _book.Tags, _srd.Tags, tags => tags.Count == 0),
            Rules = rules,
            Facets =
            [
                .. _book.Facets.Where(facet => !ComesFromSrd(facet)),
                .. _srd.Facets.Where(ComesFromSrd),
            ],
            Completion = new EntryCompletion(
                _srd.Layer.PackId,
                _srd.Layer.Sources.FirstOrDefault(source => source.Source == _srd.Source)
                    ?? new EntrySource(_srd.Source, _srd.Kind, Page: null),
                _parts)
            {
                HasImage = _srd.Layer.Image is not null && _srd.Layer.PrimarySource.Kind == SourceKind.Srd && !_omits.Contains(EntryPart.Image),
                Languages = [.. _srd.Name.Texts.Keys.Append(_srd.Layer.OriginalLanguage).Distinct(StringComparer.Ordinal)],
            },
        };
    }

    private EntryRules CompleteRules()
    {
        var (own, srd) = (_book.Rules, _srd.Rules);
        return new EntryRules(
            CompleteData(own.Data, srd.Data),
            CompleteRule(EntryPart.Choices, own.Choices, srd.Choices),
            CompleteRule(EntryPart.Grants, own.Grants, srd.Grants),
            CompleteRule(EntryPart.Rolls, own.Rolls, srd.Rolls),
            CompleteRule(EntryPart.Progression, own.Progression, srd.Progression),
            CompleteRule(EntryPart.Prerequisites, own.Prerequisites, srd.Prerequisites),
            CompleteRule(EntryPart.Params, own.Params, srd.Params),
            CompleteRule(EntryPart.Capacity, own.Capacity, srd.Capacity),
            CompleteRule(EntryPart.Contents, own.Contents, srd.Contents),
            CompleteRule(EntryPart.RollTable, own.RollTable, srd.RollTable));
    }

    private string? CompleteRule(string part, string? own, string? srd) => Choose(part, own, srd, IsMissing);

    private IReadOnlyDictionary<string, IReadOnlyList<string>> CompleteForms(
        string part, IReadOnlyDictionary<string, IReadOnlyList<string>> own, IReadOnlyDictionary<string, IReadOnlyList<string>> srd) =>
        Choose(part, own, srd, forms => forms.Values.All(list => list.Count == 0));

    private T Choose<T>(string part, T own, T srd, Func<T, bool> isMissing)
    {
        if (!isMissing(own) || isMissing(srd) || _omits.Contains(part))
        {
            return own;
        }

        _parts.Add(part);
        return srd;
    }

    private LocalizedText? CompleteText(string part, LocalizedText? own, LocalizedText? srd)
    {
        if (srd is null || _omits.Contains(part))
        {
            return own;
        }

        var added = srd.Texts
            .Where(text => own?.Has(text.Key) != true && !_omits.Contains(EntryPart.Of(part, text.Key)))
            .ToArray();
        if (added.Length == 0)
        {
            return own;
        }

        _parts.AddRange(added.Select(text => EntryPart.Of(part, text.Key)));
        return new LocalizedText((own?.Texts ?? new Dictionary<string, string>()).Concat(added).ToDictionary(StringComparer.Ordinal));
    }

    private string? CompleteData(string? own, string? srd)
    {
        if (IsMissing(srd) || _omits.Contains(EntryPart.Data))
        {
            return own;
        }

        using var srdDocument = JsonDocument.Parse(srd!);
        using var ownDocument = JsonDocument.Parse(IsMissing(own) ? "{}" : own!);
        if (srdDocument.RootElement.ValueKind != JsonValueKind.Object || ownDocument.RootElement.ValueKind != JsonValueKind.Object)
        {
            return own;
        }

        var added = srdDocument.RootElement.EnumerateObject()
            .Where(property => !IsMissing(property.Value.GetRawText())
                && !_omits.Contains(EntryPart.Of(EntryPart.Data, property.Name))
                && (!ownDocument.RootElement.TryGetProperty(property.Name, out var value) || IsMissing(value.GetRawText())))
            .ToArray();
        if (added.Length == 0)
        {
            return own;
        }

        var names = added.Select(property => property.Name).ToHashSet(StringComparer.Ordinal);
        _parts.AddRange(added.Select(property => EntryPart.Of(EntryPart.Data, property.Name)));
        return WriteObject(ownDocument.RootElement.EnumerateObject().Where(property => !names.Contains(property.Name)).Concat(added));
    }

    private static string WriteObject(IEnumerable<JsonProperty> properties)
    {
        using var buffer = new MemoryStream();
        using (var writer = new Utf8JsonWriter(buffer))
        {
            writer.WriteStartObject();
            foreach (var property in properties)
            {
                writer.WritePropertyName(property.Name);
                writer.WriteRawValue(property.Value.GetRawText(), skipInputValidation: true);
            }

            writer.WriteEndObject();
        }

        return Encoding.UTF8.GetString(buffer.ToArray());
    }

    // A null says nothing, as an empty list or object does. Only `omits` leaves a part out on purpose.
    private static bool IsMissing(string? json) =>
        json is null
        || string.Concat(json.Where(character => !char.IsWhiteSpace(character)).Take(5)) is "" or "[]" or "{}" or "null";
}
