using DmTool.Domain.Compendium;

namespace DmTool.Application.Characters;

internal sealed record LockedEntry(string Id, CompendiumEntry? Entry, bool IsChosen = false, bool IsItem = false)
{
    public string NameIn(string locale) =>
        Entry?.Name.Resolve(locale, Entry.OriginalLanguage).Text ?? Id;
}
