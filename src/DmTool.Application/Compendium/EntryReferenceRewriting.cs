using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

internal static class EntryReferenceRewriting
{
    public static void ApplyTo(this EntryReplacements replacements, IReferencesEntries target)
    {
        if (replacements.IsEmpty)
        {
            return;
        }

        target.MapEntryReferences(replacements.AsMap());
    }

    public static EntryReferenceMap AsMap(this EntryReplacements replacements) =>
        (_, form, value, _) => form switch
        {
            EntryReferenceForm.Id => replacements.InId(value),
            EntryReferenceForm.Json => replacements.InJson(value),
            _ => replacements.InMarkdown(value),
        };
}
