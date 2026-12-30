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
    private const string Old = ReferencingAggregates.Old;
    private const string New = "dnd-2024:item:new";
    private const string Link = ReferencingAggregates.Link;

    private static readonly Instant Now = WorldFactory.CreatedAt;

    private static readonly string[] NoReferences =
    [
        "ArticleText.Aliases", "ArticleText.Name", "ContentLanguage.Value", "Article.SourceKey", "ArticleReference.Field", "Campaign.Name",
        "Character.Aliases", "Character.Name", "CharacterAddition.Note", "CharacterAddition.Role", "CharacterCalculation.PluginVersion", "CharacterCalculation.Rolls.Key",
        "Combatant.Name", "Encounter.Title", "Fighter.InitiativeDice", "Fighter.Name", "Session.Title", "Statblock.Name",
        "Statblock.SourceKey", "WorkflowDraft.StepId", "WorkflowDraft.WorkflowId", "World.Name", "OfficialSetting.Name", "Party.Name",
        "Party.PlannedPlayers",
    ];

    public static TheoryData<string> Aggregates => new(ReferencingAggregates.Build().Keys);

    [Theory]
    [MemberData(nameof(Aggregates))]
    public void EveryTextAndEntryIdIsRewrittenAndGoesBack(string aggregate)
    {
        var target = ReferencingAggregates.Build()[aggregate].Create();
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

    [Theory]
    [MemberData(nameof(Aggregates))]
    public void EveryEntryReferenceHasAPlaceOnTheCleanUpPage(string aggregate)
    {
        var (kind, create) = ReferencingAggregates.Build()[aggregate];

        create().MapEntryReferences((path, form, value, _) =>
        {
            CompendiumReferencePlaces.Of(kind, path, form, isLink: false);
            return value;
        });
    }

    [Fact]
    public void ANewKindOfPlaceIsRefused()
    {
        var refused = Assert.Throws<InvalidOperationException>(() => CompendiumReferencePlaces.Of(
            MigrationSubjectKind.World, "somethingNew", EntryReferenceForm.Id, isLink: false));

        Assert.Contains(nameof(CompendiumReferencePlaces), refused.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void ARewrittenFieldThatGetsTooLongIsRefused()
    {
        var campaign = ReferencingAggregates.Campaign(Link + new string('x', Domain.Campaigns.Campaign.PitchMaxLength - Link.Length));

        var refused = Assert.Throws<DomainException>(() => ReferenceBackup.Rewrite(
            campaign, (_, _, value, _) => value.Replace("item:old", "item:longer-name", StringComparison.Ordinal)));

        Assert.Contains("pitch", refused.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void OnlyWhatHasNotChangedSinceGoesBack()
    {
        var log = ReferencingAggregates.Log();
        var backup = ReferenceBackup.Rewrite(log, Rename);
        log.Change(SessionLogKind.GameMaster, "Edited.", log.Secret.Value, null, Now);

        Assert.False(backup.Restore(log));

        Assert.Equal(("Edited.", Link), (log.Text, log.Secret.Value));
    }

    [Fact]
    public void TwoGroupsOfAFightAreNeverMerged()
    {
        var session = ReferencingAggregates.Session(ReferencingAggregates.Fighter($"Enemy:{Old}", initiative: 12), ReferencingAggregates.Fighter($"Enemy:{New}", initiative: 3));

        ReferenceBackup.Rewrite(session, Rename);

        Assert.Equal([$"Enemy:{Old}", $"Enemy:{New}"], session.Run.Value.Fights[0].Fighters.Select(fighter => fighter.GroupKey));
    }

    [Fact]
    public void RemovedFightersStayInTheGroupOfThoseWhoFight()
    {
        var removed = ReferencingAggregates.Fighter($"Enemy:{Old}", initiative: 12);
        var session = ReferencingAggregates.Session([removed], ReferencingAggregates.Fighter($"Enemy:{Old}", initiative: 12));

        ReferenceBackup.Rewrite(session, Rename);

        var fight = session.Run.Value.Fights[0];
        Assert.Equal(($"Enemy:{New}", $"Enemy:{New}"), (fight.Fighters[0].GroupKey, fight.Removed[0].GroupKey));
        Assert.Equal(CompendiumEntryId.From(New), Assert.Single(fight.Removed[0].Conditions).EntryId);
    }

    [Fact]
    public void AHazardOfAFightStaysThatHazardWhenItsEntryIsRenamed()
    {
        var hazard = HazardId.New();
        var session = ReferencingAggregates.Session(ReferencingAggregates.Fighter($"hazard:{hazard.Value:N}:{Old}", initiative: 12));

        ReferenceBackup.Rewrite(session, Rename);

        var fighter = session.Run.Value.Fights[0].Fighters[0];
        Assert.Equal(($"hazard:{hazard.Value:N}:{New}", hazard), (fighter.GroupKey, fighter.HazardId));
        Assert.Equal(CompendiumEntryId.From(New), fighter.Source!.EntryId);
    }

    [Fact]
    public void AGroupIsNotMergedWithARemovedOne()
    {
        var session = ReferencingAggregates.Session([ReferencingAggregates.Fighter($"Enemy:{New}", initiative: 3)], ReferencingAggregates.Fighter($"Enemy:{Old}", initiative: 12));

        ReferenceBackup.Rewrite(session, Rename);

        var fight = session.Run.Value.Fights[0];
        Assert.Equal(($"Enemy:{Old}", $"Enemy:{New}"), (fight.Fighters[0].GroupKey, fight.Removed[0].GroupKey));
    }

    private static string Rename(string path, EntryReferenceForm form, string value, int maxLength) =>
        value.Replace("item:old", "item:new", StringComparison.Ordinal);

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
