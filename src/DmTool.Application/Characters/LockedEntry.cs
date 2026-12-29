using DmTool.Domain.Compendium;

namespace DmTool.Application.Characters;

internal sealed record LockedEntry(string Id, CompendiumEntry? Entry, bool IsChosen = false, bool IsItem = false)
{
    public string NameIn(string locale) =>
        Entry?.Views[0] is { } view ? view.Name.Resolve(locale, view.Layer.OriginalLanguage).Text : Id;
}
