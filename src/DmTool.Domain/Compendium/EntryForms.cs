namespace DmTool.Domain.Compendium;

public sealed class EntryForms(
    IReadOnlyDictionary<string, IReadOnlyList<string>> wordForms,
    IReadOnlyDictionary<string, IReadOnlyList<string>> listForms)
{
    public static EntryForms None { get; } = new(
        new Dictionary<string, IReadOnlyList<string>>(), new Dictionary<string, IReadOnlyList<string>>());

    public IReadOnlyDictionary<string, IReadOnlyList<string>> WordForms { get; } = wordForms;

    public IReadOnlyDictionary<string, IReadOnlyList<string>> ListForms { get; } = listForms;

    public IEnumerable<string> All => WordForms.Values.Concat(ListForms.Values).SelectMany(forms => forms);

    public IReadOnlyList<string> WordFormsIn(string locale) => In(WordForms, locale);

    public IReadOnlyList<string> ListFormsIn(string locale) => In(ListForms, locale);

    private static IReadOnlyList<string> In(IReadOnlyDictionary<string, IReadOnlyList<string>> forms, string locale) =>
        forms.GetValueOrDefault(locale) ?? forms.GetValueOrDefault(locale.Split('-')[0]) ?? [];
}
