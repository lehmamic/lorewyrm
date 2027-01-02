using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using NSubstitute;

namespace DmTool.Application.Tests.Compendium;

public sealed class EntryReplacementCatalogTests
{
    private static readonly RuleSystemId System = RuleSystemCatalog.DnD2024;
    private static readonly CompendiumEntryId Former = CompendiumEntryId.From("dnd-2024:monster:bog-toad");
    private static readonly CompendiumEntryId Renamed = CompendiumEntryId.From("dnd-2024:monster:cave-toad");

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ALoadThatAnInvalidationOvertakesNeverKeepsWhatItReadBefore()
    {
        var before = new TaskCompletionSource<CompendiumReplacements>();
        var after = new CompendiumReplacements([new ReplacementClaim(Renamed, Former, IsActive: true)], new HashSet<CompendiumEntryId> { Renamed });
        var compendium = Substitute.For<ICompendiumEntryReader>();
        compendium.ListReplacementsAsync(System, Arg.Any<IReadOnlyCollection<CompendiumEntryId>>(), Arg.Any<CancellationToken>())
            .Returns(before.Task, Task.FromResult(after));
        var catalog = new EntryReplacementCatalog(compendium, Substitute.For<IRulePluginRepository>());

        var overtaken = catalog.LoadAsync(System, plugin: null, Token);
        catalog.Invalidate();
        before.SetResult(new CompendiumReplacements([], new HashSet<CompendiumEntryId>()));
        await overtaken;

        var loaded = await catalog.LoadAsync(System, plugin: null, Token);

        Assert.Equal(Renamed, loaded.Resolve(Former));
    }
}
