using DmTool.Domain.Migrations;

namespace DmTool.Domain.Compendium;

public static class CompendiumReferencePlaces
{
    public static CompendiumReferencePlace Of(
        MigrationSubjectKind kind, string path, EntryReferenceForm form, bool isLink) =>
        isLink || form == EntryReferenceForm.Markdown
            ? CompendiumReferencePlace.MarkdownLink
            : (kind, path.Split('.')) switch
            {
                (MigrationSubjectKind.Character, _) => CompendiumReferencePlace.Character,
                (MigrationSubjectKind.Statblock, _) => CompendiumReferencePlace.Statblock,
                (MigrationSubjectKind.Article, ["npc", "statblock"]) => CompendiumReferencePlace.Statblock,
                (MigrationSubjectKind.Article, ["vitals", ..]) => CompendiumReferencePlace.Statblock,
                (MigrationSubjectKind.Article, ["npc", "loot", ..]) => CompendiumReferencePlace.Loot,
                (MigrationSubjectKind.Encounter, ["combatants", _, "loot", ..]) => CompendiumReferencePlace.Loot,
                (MigrationSubjectKind.Encounter, ["combatants", _, "source"]) => CompendiumReferencePlace.Encounter,
                (MigrationSubjectKind.Encounter, ["hazards", _, "entry"]) => CompendiumReferencePlace.Encounter,
                (MigrationSubjectKind.Session, ["fights", _, "loot", ..]) => CompendiumReferencePlace.Loot,
                (MigrationSubjectKind.Session, ["fights", ..]) => CompendiumReferencePlace.Encounter,
                _ => throw new InvalidOperationException(
                    $"No place for the entry reference '{path}' of a {kind}. Say in {nameof(CompendiumReferencePlaces)} "
                    + $"under which {nameof(CompendiumReferencePlace)} the clean up page counts it."),
            };
}
