using System.Collections;
using System.Reflection;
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
using DmTool.Testing;
using NodaTime;

namespace DmTool.Domain.Tests.Migrations;

public sealed class EntryReferenceTraversalTests
{
    private const string Old = "dnd-2024:item:old";
    private const string New = "dnd-2024:item:new";
    private const string Link = $"[it](entry:{Old})";
    private const string Json = $$"""{"has":"{{Old}}"}""";

    private static readonly Instant Now = WorldFactory.CreatedAt;
    private static readonly CompendiumEntryId OldId = CompendiumEntryId.From(Old);

    private static readonly string[] NoReferences =
    [
        "Article.Aliases", "Article.Name", "Article.SourceKey", "ArticleReference.Field", "Campaign.Name",
        "Character.Aliases", "Character.Name", "CharacterAddition.Note", "CharacterAddition.Role", "CharacterCalculation.PluginVersion", "CharacterCalculation.Rolls.Key",
        "Combatant.Name", "Encounter.Title", "Fighter.InitiativeDice", "Fighter.Name", "Session.Title", "Statblock.Name",
        "Statblock.SourceKey", "WorkflowDraft.StepId", "WorkflowDraft.WorkflowId", "World.Name", "OfficialSetting.Name", "Party.Name",
        "Party.PlannedPlayers",
    ];

    public static TheoryData<string> Aggregates => new(Build().Keys);

    [Theory]
    [MemberData(nameof(Aggregates))]
    public void EveryTextAndEntryIdIsRewrittenAndGoesBack(string aggregate)
    {
        var target = Build()[aggregate]();
        var before = Leaves(target);
        var updatedAt = UpdatedAt(target);

        var backup = ReferenceBackup.Rewrite(target, Rename);
        var after = Leaves(target);

        Assert.Empty(before.Where(leaf => leaf.Value is null).Select(leaf => leaf.Property)
            .Except(before.Where(leaf => leaf.Value is not null).Select(leaf => leaf.Property))
            .Except(NoReferences));
        Assert.Empty(after
            .Where(leaf => leaf.Value is { } value && !NoReferences.Contains(leaf.Property) && !value.Contains("item:new"))
            .Select(leaf => $"{leaf.Property} = {leaf.Value}"));
        Assert.Equal(updatedAt, UpdatedAt(target));

        Assert.True(backup.Restore(target));
        Assert.Equal(before.Select(leaf => (leaf.Property, leaf.Value)), Leaves(target).Select(leaf => (leaf.Property, leaf.Value)));
    }

    [Fact]
    public void ARewrittenFieldThatGetsTooLongIsRefused()
    {
        var campaign = Campaign(Link + new string('x', Domain.Campaigns.Campaign.PitchMaxLength - Link.Length));

        var refused = Assert.Throws<DomainException>(() => ReferenceBackup.Rewrite(
            campaign, (_, _, value, _) => value.Replace("item:old", "item:longer-name", StringComparison.Ordinal)));

        Assert.Contains("pitch", refused.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void OnlyWhatHasNotChangedSinceGoesBack()
    {
        var log = Log();
        var backup = ReferenceBackup.Rewrite(log, Rename);
        log.Change(SessionLogKind.GameMaster, "Edited.", log.Secret.Value, null, Now);

        Assert.False(backup.Restore(log));

        Assert.Equal(("Edited.", Link), (log.Text, log.Secret.Value));
    }

    [Fact]
    public void TwoGroupsOfAFightAreNeverMerged()
    {
        var session = Session(Fighter($"Enemy:{Old}", initiative: 12), Fighter($"Enemy:{New}", initiative: 3));

        ReferenceBackup.Rewrite(session, Rename);

        Assert.Equal([$"Enemy:{Old}", $"Enemy:{New}"], session.Run.Value.Fights[0].Fighters.Select(fighter => fighter.GroupKey));
    }

    [Fact]
    public void RemovedFightersStayInTheGroupOfThoseWhoFight()
    {
        var removed = Fighter($"Enemy:{Old}", initiative: 12);
        var session = Session([removed], Fighter($"Enemy:{Old}", initiative: 12));

        ReferenceBackup.Rewrite(session, Rename);

        var fight = session.Run.Value.Fights[0];
        Assert.Equal(($"Enemy:{New}", $"Enemy:{New}"), (fight.Fighters[0].GroupKey, fight.Removed[0].GroupKey));
        Assert.Equal(CompendiumEntryId.From(New), Assert.Single(fight.Removed[0].Conditions).EntryId);
    }

    [Fact]
    public void AGroupIsNotMergedWithARemovedOne()
    {
        var session = Session([Fighter($"Enemy:{New}", initiative: 3)], Fighter($"Enemy:{Old}", initiative: 12));

        ReferenceBackup.Rewrite(session, Rename);

        var fight = session.Run.Value.Fights[0];
        Assert.Equal(($"Enemy:{Old}", $"Enemy:{New}"), (fight.Fighters[0].GroupKey, fight.Removed[0].GroupKey));
    }

    private static string Rename(string path, EntryReferenceForm form, string value, int maxLength) =>
        value.Replace("item:old", "item:new", StringComparison.Ordinal);

    private static Dictionary<string, Func<IReferencesEntries>> Build() =>
        new()
        {
            ["character"] = Character,
            ["statblock"] = () => Statblock(StatblockBase.OfEntry(OldId)),
            ["article"] = () => Article(NpcStatblock.OfEntry(OldId), LootItem.OfEntry(OldId), LootItem.OfText(Link)),
            ["encounter"] = Encounter,
            ["session"] = () => Session([Fighter($"Enemy:{Old}", initiative: 12)], Fighter($"Enemy:{Old}", initiative: 12)),
            ["sessionLog"] = Log,
            ["world"] = World,
            ["campaign"] = () => Campaign(Link),
        };

    private static Character Character() =>
        new(
            CharacterId.New(), UserId.New(), RuleSystemCatalog.DnD2024, "Mira", CharacterStatus.Active, Json,
            new WorkflowDraft("level-up", "points", Json, Now), PluginVersion.From("1.0.0"), [], origin: null,
            createdForCampaignId: null, Now, Now, deletedAt: null, play: Json,
            calculation: new CharacterCalculation(
                "1.0.0", Now, Json, new Dictionary<string, string> { ["en"] = Json },
                ContentPacks: new Dictionary<ContentPackId, string>(),
                UsedEntries: new Dictionary<CompendiumEntryId, ContentPackId> { [OldId] = ContentPackId.From("sample") }),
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
            ArticleId.New(), ArticleScope.OfCampaign(WorldId.New(), CampaignId.New()), "Vex", ArticleCategory.Person, parentId: null,
            order: null, ArticleStatus.Draft, Link, Link, [new ArticleReference("home", ArticleId.New())],
            [new SceneTransition(ArticleId.New(), Link)], "vex", Now, Now, deletedAt: null,
            new NpcDetails(Link, Link, Link, Link, Link, Link, statblock, loot),
            aliases: ["V"], role: Link, assignedNpcs: [ArticleId.New()],
            vitals: new NpcVitals(10, 1, 0, [new FighterCondition(OldId, 1)]));

    private static Encounter Encounter() =>
        new(
            EncounterId.New(), CampaignId.New(), "Ambush",
            [
                new Combatant(
                    CombatantId.New(), "Rat", CombatantSource.OfEntry(OldId), CombatantSide.Enemy, 1,
                    [new CombatantLoot(LootItem.OfEntry(OldId), 2), new CombatantLoot(LootItem.OfText(Link))]),
            ],
            participantIds: null, sceneIds: [ArticleId.New()], sessionId: null, Now, Now, deletedAt: null);

    private static Fighter Fighter(string groupKey, int initiative) =>
        new(
            FighterId.New(), CombatantId.New(), null, "Rat", 1, FighterSide.Enemy, groupKey, initiative, 0, "2d20kl1", 10, 0, 0,
            [new FighterCondition(OldId, 1)], IsOut: false);

    private static Session Session(params Fighter[] fighters) => Session([], fighters);

    private static Session Session(IReadOnlyList<Fighter> removed, params Fighter[] fighters) =>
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

    private static SessionLog Log() =>
        new(
            SessionLogId.New(), SessionId.New(), CampaignId.New(), UserId.New(), SessionLogKind.GameMaster, null, Link, Link,
            isReleased: false, isSecretReleased: true, Now, Now, deletedAt: null);

    private static World World()
    {
        var world = WorldFactory.Eberron(UserId.New());
        world.Update("Eberron", Link, Link, Now);
        return world;
    }

    private static Campaign Campaign(string pitch)
    {
        var started = CampaignFactory.Start(WorldFactory.Own(UserId.New()), UserId.New());
        return new Campaign(
            started.Id, started.WorldId, started.Kind, started.Name, pitch, started.RuleSystemId, started.RuleSystemMajor,
            started.StartLevel, started.Party, started.Rhythm, Appearance.Default, started.Members, Now, Now, null);
    }

    private static Instant? UpdatedAt(IReferencesEntries target) =>
        (Instant?)target.GetType().GetProperty("UpdatedAt")!.GetValue(target);

    private static List<(string Property, string? Value)> Leaves(object root)
    {
        var leaves = new List<(string, string?)>();
        Walk(root);
        return leaves;

        void Walk(object node)
        {
            foreach (var property in node.GetType().GetProperties(BindingFlags.Public | BindingFlags.Instance)
                         .Where(property => property.GetIndexParameters().Length == 0))
            {
                var type = Nullable.GetUnderlyingType(property.PropertyType) ?? property.PropertyType;
                Visit($"{node.GetType().Name}.{property.Name}", type, property.GetValue(node));
            }
        }

        void Visit(string name, Type type, object? value)
        {
            if (type == typeof(string) || type == typeof(CompendiumEntryId))
            {
                leaves.Add((name, value?.ToString()));
            }
            else if (value is IDictionary || (value?.GetType().GetInterface("IReadOnlyDictionary`2")) is not null)
            {
                foreach (var pair in (IEnumerable)value!)
                {
                    var key = pair.GetType().GetProperty("Key")!.GetValue(pair)!;
                    var entry = pair.GetType().GetProperty("Value")!.GetValue(pair)!;
                    Visit($"{name}.Key", key.GetType(), key);
                    Visit(name, entry.GetType(), entry);
                }
            }
            else if (value is IEnumerable items)
            {
                foreach (var item in items.Cast<object>())
                {
                    Visit(name, item.GetType(), item);
                }
            }
            else if (value is not null && IsPartOfAnAggregate(value.GetType()))
            {
                Walk(value);
            }
        }

        static bool IsPartOfAnAggregate(Type type) =>
            type.Namespace?.StartsWith("DmTool.Domain", StringComparison.Ordinal) == true
            && !type.IsEnum
            && !type.Name.EndsWith("Id", StringComparison.Ordinal)
            && type != typeof(PluginVersion);
    }
}
