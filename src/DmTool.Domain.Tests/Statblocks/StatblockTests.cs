using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Statblocks;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Domain.Tests.Statblocks;

public sealed class StatblockTests
{
    private static readonly Instant Now = Instant.FromUtc(2026, 12, 1, 9, 0);
    private static readonly Instant Later = Now.Plus(Duration.FromHours(1));
    private static readonly CampaignId Campaign = CampaignId.New();
    private static readonly CompendiumEntryId Goblin = CompendiumEntryId.From("dnd-2024:monster:goblin");

    [Fact]
    public void StartsWithTrimmedTextsAndNoBase()
    {
        var statblock = Statblock.Create(Campaign, " Harbour Guard ", "{}", "  ", StateVersions.Current, Now, Goblin, " statblock:guard ");

        Assert.Equal(("Harbour Guard", "{}", null), (statblock.Name, statblock.Data, statblock.Notes));
        Assert.Equal((Goblin, "statblock:guard"), (statblock.CopiedFromEntryId, statblock.SourceKey));
        Assert.Null(statblock.Base);
    }

    [Fact]
    public void RefusesTextsThatAreMissingOrTooLong()
    {
        Assert.Throws<DomainException>(() => Create(" "));
        Assert.Throws<DomainException>(() => Create(new string('a', Statblock.NameMaxLength + 1)));

        var statblock = Create();
        Assert.Throws<DomainException>(() =>
            statblock.Update("Guard", new string('a', Statblock.DataMaxLength + 1), null, StateVersions.Current, Later));
        Assert.Throws<DomainException>(() =>
            statblock.Update("Guard", "{}", new string('a', Statblock.NotesMaxLength + 1), StateVersions.Current, Later));
    }

    [Fact]
    public void IsBasedOnAnEntryOrAnotherStatblock()
    {
        var @base = Create("Guard");
        var unique = Create("One-Eye");

        unique.BaseOn(Goblin, isUsedAsBase: false);
        Assert.Equal((Goblin, null), (unique.Base!.EntryId, unique.Base.StatblockId));

        unique.BaseOn(@base, isUsedAsBase: false);
        Assert.Equal((null, @base.Id), (unique.Base!.EntryId, unique.Base.StatblockId));

        unique.RemoveBase();
        Assert.Null(unique.Base);
    }

    [Fact]
    public void RefusesABaseThatWouldBuildAChain()
    {
        var @base = Create("Guard");
        var unique = Create("One-Eye");
        unique.BaseOn(@base, isUsedAsBase: false);

        Assert.Throws<DomainException>(() => Create().BaseOn(unique, isUsedAsBase: false));
        Assert.Throws<DomainException>(() => @base.BaseOn(Goblin, isUsedAsBase: true));
        Assert.Throws<DomainException>(() => @base.BaseOn(@base, isUsedAsBase: false));
    }

    [Fact]
    public void RefusesABaseOfAnotherCampaignOrADeletedOne()
    {
        var foreign = Statblock.Create(CampaignId.New(), "Guard", "{}", null, StateVersions.Current, Now);
        var deleted = Create("Guard");
        deleted.Delete(Later);

        Assert.Throws<DomainException>(() => Create().BaseOn(foreign, isUsedAsBase: false));
        Assert.Throws<DomainException>(() => Create().BaseOn(deleted, isUsedAsBase: false));
    }

    [Fact]
    public void ADeletedStatblockChangesOnlyAfterItIsRestored()
    {
        var statblock = Create();
        statblock.Delete(Later);

        Assert.True(statblock.IsDeleted);
        Assert.Throws<DomainException>(() => statblock.Update("Guard", "{}", null, StateVersions.Current, Later));
        Assert.Throws<DomainException>(() => statblock.BaseOn(Goblin, isUsedAsBase: false));
        Assert.Throws<DomainException>(() => statblock.Delete(Later));

        statblock.Restore(Later);
        statblock.Update("Captain", """{"ac":15}""", "Loyal", StateVersions.Current, Later);

        Assert.Equal(("Captain", """{"ac":15}""", "Loyal"), (statblock.Name, statblock.Data, statblock.Notes));
    }

    [Fact]
    public void AnUpdateSetsTheStateVersion()
    {
        var statblock = Create();
        Assert.Equal(StateVersions.Current, statblock.StateVersion);

        statblock.Update("Guard", "{}", null, PluginVersion.From("1.1.0"), Later);
        statblock.RemoveBase();

        Assert.Equal("1.1.0", statblock.StateVersion.Value);
    }

    private static Statblock Create(string name = "Guard") => Statblock.Create(Campaign, name, "{}", null, StateVersions.Current, Now);
}
