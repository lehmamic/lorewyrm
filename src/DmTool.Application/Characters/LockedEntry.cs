using DmTool.Domain.Compendium;

namespace DmTool.Application.Characters;

internal sealed record LockedEntry(string Id, CompendiumEntry? Entry, bool IsChosen = false, bool IsItem = false)
{
    public string NameIn(string locale) =>
        Entry?.MainLayer is { } layer ? layer.Name.Resolve(locale, layer.OriginalLanguage).Text : Id;
}
