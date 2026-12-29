using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Statblocks;
using DmTool.Testing;
using NodaTime;
using NSubstitute;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Application.Tests.Cleanup;

public sealed class ReplaceRemovedEntryTests
{
    private const string Lamp = "dnd-2024:item:lamp";
    private const string OldLamp = "dnd-2024:item:old-lamp";
    private const string Lantern = "dnd-2024:item:lantern";
    private const string Torch = "dnd-2024:item:torch";
    private const string Second = "second-pack";

    private static readonly Instant Now = WorldFactory.CreatedAt;

    private readonly CleanupScenario _scenario = new();

    public ReplaceRemovedEntryTests()
    {
        Seed(Lamp, Layer(removedAt: Now, name: Text("Lamp")));
        Seed(Lantern, Layer(name: Text("Lantern")));
        Seed(Torch, Layer(name: Text("Torch")));
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private HandlerContext Context => _scenario.Context;

    [Fact]
    public async Task RewritesTheReferencesAndTheEntryCanBeDeleted()
    {
        var statblock = Uses(Lamp);

        var run = await _scenario.ReplaceAsync(Lamp, Lantern);
        await _scenario.Migrations.WorkAsync();

        Assert.Equal((MigrationTrigger.ChosenReplacement, "Lamp", "Lantern"), (run.Trigger, run.CauseName, run.TargetVersion));
        Assert.Equal($"[it](entry:{Lantern})", statblock.Notes);
        var row = Assert.Single((await _scenario.ListAsync()).Entries);
        Assert.Equal((false, Lantern, "Lantern"), (row.IsUsed, row.Replacement!.Id, row.Replacement.Name));
        Assert.Contains(Context.SignedIn.Value.ToString(), Assert.Single(_scenario.ReplaceLog.Entries).Message, StringComparison.Ordinal);

        Assert.Equal(1, (await _scenario.DeleteEntryAsync(Lamp)).Deleted);
        Assert.Equal(Lantern, await ResolveAsync(Lamp));
    }

    [Fact]
    public async Task FormerIdsLeadToTheReplacementToo()
    {
        Seed(Lamp, Layer(removedAt: Now) with { Replaces = [CompendiumEntryId.From(OldLamp)] });
        var statblock = Uses(OldLamp);

        await _scenario.ReplaceAsync(Lamp, Lantern);
        await _scenario.Migrations.WorkAsync();

        Assert.Equal($"[it](entry:{Lantern})", statblock.Notes);
    }

    [Fact]
    public async Task TheChoiceComesBeforeTheClaimOfAPack()
    {
        Seed(Torch, Layer() with { Replaces = [CompendiumEntryId.From(Lamp)] });
        Assert.Equal(Torch, await ResolveAsync(Lamp));

        await _scenario.ReplaceAsync(Lamp, Lantern);

        Assert.Equal(Lantern, await ResolveAsync(Lamp));
    }

    [Fact]
    public async Task ARemovedLayerRewritesOnceAndTheActiveEntryStaysReachable()
    {
        Seed(Lamp, Layer(), Layer(Second, removedAt: Now));
        var statblock = Uses(Lamp);

        await _scenario.ReplaceAsync(Lamp, Lantern);
        await _scenario.Migrations.WorkAsync();

        Assert.Equal($"[it](entry:{Lantern})", statblock.Notes);
        Assert.Empty(Context.EntryReplacements.Choices);
        Assert.Equal(Lamp, await ResolveAsync(Lamp));
        Assert.Equal(1, (await _scenario.DeleteAsync(new Application.Cleanup.ContentToDelete(Lamp, Second))).Deleted);
    }

    [Fact]
    public async Task TakingBackARunOfALayerNeverLeadsNowhereAfterItsEntryIsDeleted()
    {
        Seed(Lamp, Layer(), Layer(Second, removedAt: Now));
        var statblock = Uses(Lamp);
        await _scenario.ReplaceAsync(Lamp, Lantern);
        await _scenario.Migrations.WorkAsync();
        Seed(Lamp, Layer(removedAt: Now), Layer(Second, removedAt: Now));
        Assert.Equal(1, (await _scenario.DeleteEntryAsync(Lamp)).Deleted);

        await _scenario.Migrations.RevertAsync(Assert.Single(_scenario.Migrations.Runs));

        Assert.Equal($"[it](entry:{Lamp})", statblock.Notes);
        Assert.Equal(Lantern, await ResolveAsync(Lamp));
    }

    [Fact]
    public async Task TheRunOfALayerNeverComesBeforeTheReplacementOfAPack()
    {
        Seed(Lamp, Layer(), Layer(Second, removedAt: Now));
        Uses(Lamp);
        await _scenario.ReplaceAsync(Lamp, Lantern);
        await _scenario.Migrations.WorkAsync();
        Seed(Lamp, Layer(removedAt: Now));
        Seed(Torch, Layer() with { Replaces = [CompendiumEntryId.From(Lamp)] });

        await _scenario.DeleteEntryAsync(Lamp);

        Assert.Empty(Context.EntryReplacements.Choices);
        Assert.Equal(Torch, await ResolveAsync(Lamp));
    }

    [Fact]
    public async Task ChoosingTheSameAgainReturnsTheRunThatIsNotFinished()
    {
        var first = await _scenario.ReplaceAsync(Lamp, Lantern);
        var second = await _scenario.ReplaceAsync(Lamp, Lantern);
        await _scenario.Migrations.WorkAsync();
        var third = await _scenario.ReplaceAsync(Lamp, Lantern);

        Assert.Equal(first.Id, second.Id);
        Assert.NotEqual(first.Id, third.Id);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task TakingItBackRestoresTheReferencesAndForgetsTheChoiceWhileTheEntryExists(bool isDeleted)
    {
        var statblock = Uses(Lamp);
        await _scenario.ReplaceAsync(Lamp, Lantern);
        await _scenario.Migrations.WorkAsync();
        if (isDeleted)
        {
            await _scenario.DeleteEntryAsync(Lamp);
        }

        await _scenario.Migrations.RevertAsync(Assert.Single(_scenario.Migrations.Runs));

        Assert.Equal($"[it](entry:{Lamp})", statblock.Notes);
        Assert.Equal(isDeleted ? Lantern : Lamp, await ResolveAsync(Lamp));
    }

    [Theory]
    [InlineData(Lantern, Torch)]
    [InlineData(Lamp, Lamp)]
    [InlineData(Lamp, "dnd-2024:item:unknown")]
    [InlineData(Lamp, "dnd-2024:spell:ember-dart")]
    [InlineData("dnd-2024:item:unknown", Lantern)]
    [InlineData("lamp", Lantern)]
    public async Task RefusesWhatIsNotRemovedAndWhatCannotReplaceIt(string id, string replacement)
    {
        Seed("dnd-2024:spell:ember-dart", Layer());

        await Assert.ThrowsAsync<InvalidInputException>(() => _scenario.ReplaceAsync(id, replacement));

        Assert.Empty(_scenario.Migrations.Runs);
        Assert.Empty(Context.EntryReplacements.Choices);
    }

    [Fact]
    public async Task OnlyAdministratorsChooseAReplacement()
    {
        Context.CurrentUser.IsAdministrator.Returns(false);

        await Assert.ThrowsAsync<AccessDeniedException>(() => _scenario.ReplaceAsync(Lamp, Lantern));
    }

    private async Task<string> ResolveAsync(string id) =>
        (await Context.EntryReplacementCatalog.LoadAsync(RuleSystemCatalog.DnD2024, plugin: null, Token))
            .Resolve(CompendiumEntryId.From(id)).Value;

    private void Seed(string id, params EntryLayer[] layers) => Context.Compendium.Seed(Layered(id, layers));

    private Statblock Uses(string entryId)
    {
        var statblock = new Statblock(
            StatblockId.New(), _scenario.Migrations.Campaign.Id, "Guard", "{}", PluginVersion.From("1.1.0"),
            $"[it](entry:{entryId})", @base: null, copiedFromEntryId: null, "guard", Now, Now, deletedAt: null);
        Context.Statblocks.AddAsync(statblock, Token);
        return statblock;
    }
}
