using DmTool.Domain.Compendium;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal static class EntryFormsDocuments
{
    public static Dictionary<string, List<string>>? ToDocument(IReadOnlyDictionary<string, IReadOnlyList<string>> forms) =>
        forms.Count == 0
            ? null
            : forms.ToDictionary(language => language.Key, language => language.Value.ToList(), StringComparer.Ordinal);

    public static EntryForms FromDocument(
        Dictionary<string, List<string>>? wordForms, Dictionary<string, List<string>>? listForms) =>
        wordForms is null && listForms is null ? EntryForms.None : new EntryForms(Read(wordForms), Read(listForms));

    private static Dictionary<string, IReadOnlyList<string>> Read(Dictionary<string, List<string>>? forms) =>
        (forms ?? []).ToDictionary(
            language => language.Key, IReadOnlyList<string> (language) => language.Value, StringComparer.Ordinal);
}
