using DmTool.Domain.Compendium;
using DmTool.Testing;
using NodaTime;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Domain.Tests.Compendium;

public sealed class ContentPackRetirementTests
{
    private const string Dart = "dnd-2024:spell:ember-dart";

    private static readonly ContentPackId Core = ContentPackId.From("dnd-2024-core");
    private static readonly ContentPackId Handbook = ContentPackId.From("dnd-2024-handbook");
    private static readonly Instant Earlier = WorldFactory.CreatedAt + Duration.FromDays(1);
    private static readonly Instant Later = WorldFactory.CreatedAt + Duration.FromDays(2);

    [Fact]
    public void APackIsRetiredAndRestored()
    {
        var pack = ContentPackFactory.Pack("1.0.0");

        var retired = pack.Retire(Earlier);
        var restored = retired.Restore(Later);

        Assert.False(pack.IsRetired);
        Assert.Null(pack.Retirement);
        Assert.True(retired.IsRetired);
        Assert.Equal(Earlier, retired.Retirement!.ChangedAt);
        Assert.False(restored.IsRetired);
        Assert.Equal((Earlier, Later), (restored.Retirement!.RetiredAt, restored.Retirement.ChangedAt));
    }

    [Fact]
    public void RetiringAgainKeepsTheDateAndRestoringAnActivePackChangesNothing()
    {
        var retired = ContentPackFactory.Pack("1.0.0").Retire(Earlier);

        Assert.Equal(Earlier, retired.Retire(Later).Retirement!.RetiredAt);
        Assert.Null(ContentPackFactory.Pack("1.0.0").Restore(Later).Retirement);
    }

    [Fact]
    public void ARetiredPackWithDeletedEntriesComesBackOnlyWithAnUpload()
    {
        var cleanedUp = ContentPackFactory.Pack("1.0.0").Retire(Earlier).CleanUp(Later);

        Assert.False(cleanedUp.Retirement!.CanBeRestored);
        Assert.Contains("Upload it again", Assert.Throws<DomainException>(() => cleanedUp.Restore(Later)).Message, StringComparison.Ordinal);

        var uploaded = ContentPackFactory.Pack("1.0.0", importedAt: Later).Continuing(cleanedUp);
        Assert.False(uploaded.IsRetired);
        Assert.Equal(new PackRetirement(Earlier, Later), uploaded.Retirement);
        Assert.Null(ContentPackFactory.Pack("1.0.0").CleanUp(Later).Retirement);
    }

    [Fact]
    public void AnEntryWithoutAnyLayerIsGone()
    {
        var entry = Layered(Dart, Layer(Core.Value), Layer(Handbook.Value));

        Assert.Equal(Handbook, Assert.Single(entry.WithoutLayers(new HashSet<ContentPackId> { Core })!.Layers).PackId);
        Assert.Null(entry.WithoutLayers(new HashSet<ContentPackId> { Core, Handbook }));
    }

    [Fact]
    public void APackOfAPluginCannotBeRetired()
    {
        var pack = ContentPackFactory.Pack("1.0.0", origin: PackOrigin.Plugin);

        Assert.Throws<DomainException>(() => pack.Retire(Earlier));
    }

    [Fact]
    public void APluginReleasesItsPackAndTakesItBack()
    {
        var pack = ContentPackFactory.Pack("1.0.0", origin: PackOrigin.Plugin);

        var released = pack.ReleaseFromPlugin(Earlier);

        Assert.True(pack.ComesWithPlugin);
        Assert.False(released.ComesWithPlugin);
        Assert.Equal((PackOrigin.Plugin, Earlier), (released.Origin, released.ReleasedByPluginAt!.Value));
        Assert.Equal(Earlier, released.ReleaseFromPlugin(Later).ReleasedByPluginAt);
        Assert.Throws<DomainException>(() => released.Retire(Later));
        Assert.True(released.ReturnToPlugin().ComesWithPlugin);
    }

    [Fact]
    public void AContentPackIsNeverReleasedByAPlugin()
    {
        var pack = ContentPackFactory.Pack("1.0.0").ReleaseFromPlugin(Earlier);

        Assert.False(pack.ComesWithPlugin);
        Assert.Null(pack.ReleasedByPluginAt);
    }

    [Fact]
    public void CopiesKeepTheReleaseButANewImportStartsWithoutIt()
    {
        var released = ContentPackFactory.Pack("1.0.0", origin: PackOrigin.Plugin).ReleaseFromPlugin(Earlier);

        var next = ContentPackFactory.Pack("1.1.0", origin: PackOrigin.Plugin, importedAt: Later).Continuing(released);

        Assert.Equal(Earlier, released.WithoutContentHash().ReleasedByPluginAt);
        Assert.Equal(Earlier, released.WithImportedAt(Later).ReleasedByPluginAt);
        Assert.Null(next.ReleasedByPluginAt);
        Assert.True(next.ComesWithPlugin);
    }

    [Fact]
    public void ANewImportCarriesTheRetirement()
    {
        var installed = ContentPackFactory.Pack("1.0.0").Retire(Earlier).Restore(Later);

        var next = ContentPackFactory.Pack("1.1.0", importedAt: Later).Continuing(installed);

        Assert.Equal(installed.Retirement, next.Retirement);
        Assert.Equal(installed.FirstImportedAt, next.FirstImportedAt);
        Assert.Equal(installed.Retirement, next.WithoutContentHash().Retirement);
        Assert.Equal(installed.Retirement, next.WithImportedAt(Later).Retirement);
    }

    [Fact]
    public void ARetiredLayerGivesWayToALiveOne()
    {
        var entry = Layered(Dart, Layer(Core.Value, name: Text("Core Dart")), Layer(Handbook.Value, name: Text("Handbook Dart"), firstImportedAt: Later));

        var retired = entry.WithRetired(Core, Earlier);

        Assert.False(retired.IsRemoved);
        Assert.Null(retired.RemovedAt);
        Assert.Equal(Handbook, retired.MainLayer.PackId);
        Assert.False(entry.DependsOn(Core));
        Assert.True(retired.DependsOn(Handbook));
        Assert.Equal(Core, retired.WithRetired(Core, null).MainLayer.PackId);
    }

    [Fact]
    public void AnEntryWithoutAnotherLiveLayerIsRemovedUntilItIsRestored()
    {
        var entry = Entry(pack: Core.Value);

        var retired = entry.WithRetired(Core, Earlier).WithRetired(Core, Later);

        Assert.True(retired.IsRemoved);
        Assert.Equal(Earlier, retired.RemovedAt);
        Assert.True(retired.DependsOn(Core));
        Assert.False(retired.DependsOn(Handbook));
        Assert.False(retired.WithRetired(Core, null).IsRemoved);
    }

    [Fact]
    public void RestoringKeepsALayerThatAnImportRemoved()
    {
        var entry = Entry(pack: Core.Value, removedAt: Earlier);

        var restored = entry.WithRetired(Core, Later).WithRetired(Core, null);

        Assert.True(restored.IsRemoved);
        Assert.Equal(Earlier, restored.RemovedAt);
    }
}
