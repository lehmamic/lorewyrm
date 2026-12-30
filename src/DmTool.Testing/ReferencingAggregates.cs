using DmTool.Domain.Appearances;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using NodaTime;

namespace DmTool.Testing;

public static class ReferencingAggregates
{
    public const string Old = "dnd-2024:item:old";
    public const string Link = $"[it](entry:{Old})";
    private const string Json = $$"""{"has":"{{Old}}"}""";

    private static readonly Instant Now = WorldFactory.CreatedAt;
    private static readonly CompendiumEntryId OldId = CompendiumEntryId.From(Old);

    public static Dictionary<string, (MigrationSubjectKind Kind, Func<IReferencesEntries> Create)> Build() =>
        new()
        {
            ["character"] = (MigrationSubjectKind.Character, Character),
            ["statblock"] = (MigrationSubjectKind.Statblock, () => Statblock(StatblockBase.OfEntry(OldId))),
            ["article"] = (MigrationSubjectKind.Article, () => Article(NpcStatblock.OfEntry(OldId), LootItem.OfEntry(OldId), LootItem.OfText(Link))),
            ["encounter"] = (MigrationSubjectKind.Encounter, Encounter),
            ["session"] = (MigrationSubjectKind.Session, () => Session([Fighter($"Enemy:{Old}", initiative: 12)], Fighter($"Enemy:{Old}", initiative: 12))),
            ["sessionLog"] = (MigrationSubjectKind.SessionLog, Log),
            ["world"] = (MigrationSubjectKind.World, World),
            ["campaign"] = (MigrationSubjectKind.Campaign, () => Campaign(Link)),
        };

    private static Character Character() =>
        new(
            CharacterId.New(), UserId.New(), RuleSystemCatalog.DnD2024, "Mira", CharacterStatus.Active, Json,
            new WorkflowDraft("level-up", "points", Json, Now), PluginVersion.From("1.0.0"), [], origin: null,
            createdForCampaignId: null, Now, Now, deletedAt: null, play: Json,
            calculation: new CharacterCalculation(
                "1.0.0", Now, Json, new Dictionary<string, string> { ["en"] = Json },
                ContentPacks: new Dictionary<ContentPackId, string>(),
                UsedEntries: new Dictionary<CompendiumEntryId, UsedEntry> { [OldId] = new(ContentPackId.From("sample")) }),
            aliases: ["M"],
            additions: [Addition()],
            removedAdditions: [new RemovedCharacterAddition(Addition(), CampaignId.New(), Now)]);

    private static CharacterAddition Addition() =>
        new(CharacterAdditionId.New(), OldId, "speaker", "Learned", IsFromGameMaster: true, Now);

    private static Statblock Statblock(StatblockBase @base) =>
        new(
            StatblockId.New(), CampaignId.New(), "Guard", Json, PluginVersion.From("1.0.0"), Link, @base, OldId, "guard",
            Now, Now, deletedAt: null);

    private static Article Article(NpcStatblock statblock, params LootItem[] loot) =>
        new(
            ArticleId.New(), ArticleScope.OfCampaign(WorldId.New(), CampaignId.New()),
            [ArticleText(ContentLanguage.German), ArticleText(ContentLanguage.English)],
            ArticleCategory.Person, parentId: null, order: null, ArticleStatus.Draft,
            [new ArticleReference("home", ArticleId.New())], [new SceneTransition(ArticleId.New(), Link)], "vex", Now, Now,
            deletedAt: null, new NpcDetails(statblock, loot), assignedNpcs: [ArticleId.New()],
            vitals: new NpcVitals(10, 1, 0, [new FighterCondition(OldId, 1)]));

    private static ArticleText ArticleText(ContentLanguage language) =>
        new(language, "Vex", ["V"], Link, Link, null, Link, new NpcTexts(Link, Link, Link, Link, Link, Link));

    private static Encounter Encounter() =>
        new(
            EncounterId.New(), CampaignId.New(), "Ambush",
            [
                new Combatant(
                    CombatantId.New(), "Rat", CombatantSource.OfEntry(OldId), CombatantSide.Enemy, 1,
                    [new CombatantLoot(LootItem.OfEntry(OldId), 2), new CombatantLoot(LootItem.OfText(Link))]),
            ],
            participantIds: null, sceneIds: [ArticleId.New()], sessionId: null, Now, Now, deletedAt: null,
            hazards: [new EncounterHazard(HazardId.New(), Link, OldId, 1, Link, initiative: 10, level: 1)]);

    public static Fighter Fighter(string groupKey, int initiative) =>
        new(
            FighterId.New(), CombatantId.New(), null, "Rat", 1, FighterSide.Enemy, groupKey, initiative, 0, "2d20kl1", 10, 0, 0,
            [new FighterCondition(OldId, 1)], IsOut: false);

    public static Session Session(params Fighter[] fighters) => Session([], fighters);

    public static Session Session(IReadOnlyList<Fighter> removed, params Fighter[] fighters) =>
        new(
            SessionId.New(), CampaignId.New(), "One", SessionStatus.Draft, date: null, [],
            new SessionPlan(null, [], [new PrepTask(PrepTaskId.New(), Link, IsDone: false)], null),
            Now, Now, deletedAt: null,
            run: new SessionRun(
                [new SessionPathStep(SessionPathStepId.New(), null, Link, Now)],
                Link,
                [
                    new SessionFight(
                        EncounterId.New(), 0, null, fighters, null, removed,
                        [
                            new LootMark(FighterId.New(), LootItem.OfEntry(OldId), 1, [3], isHandedOut: false, null),
                            new LootMark(FighterId.New(), LootItem.OfText(Link), 1, [], isHandedOut: true, null),
                        ]),
                ],
                [new SessionNpc(ArticleId.New(), ArticleId.New())],
                [CharacterId.New()]));

    public static SessionLog Log() =>
        new(
            SessionLogId.New(), SessionId.New(), CampaignId.New(), UserId.New(), SessionLogKind.GameMaster, null, Link, Link,
            isReleased: false, isSecretReleased: true, Now, Now, deletedAt: null);

    private static World World()
    {
        var world = WorldFactory.Eberron(UserId.New());
        world.Update("Eberron", Link, Link, Now);
        return world;
    }

    public static Campaign Campaign(string pitch)
    {
        var started = CampaignFactory.Start(WorldFactory.Own(UserId.New()), UserId.New());
        return new Campaign(
            started.Id, started.WorldId, started.Kind, started.Name, pitch, started.RuleSystemId, started.RuleSystemMajor,
            started.StartLevel, started.Party, started.Rhythm, Appearance.Default, started.Members, Now, Now, null);
    }
}
