using System.Text.Json;
using DmTool.Application.Cleanup;
using DmTool.Application.Tests.Characters;
using DmTool.Domain.Compendium;
using DmTool.Testing;
using NSubstitute;
using static DmTool.Application.Tests.Characters.CharacterPlayToolsFixture;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Application.Tests.Cleanup;

public sealed class DeleteRetiredPackOfACharacterTests
{
    private const string Lantern = "orchard-game:gear:lantern";
    private const string Core = "orchard-core";
    private const string Handbook = "orchard-handbook";

    private readonly CharacterPlayToolsFixture _fixture = new() { HasPackNumbers = true };

    [Fact]
    public async Task TheSheetAndValuesOfACharacterStayTheSameWhenARetiredPackThatAnActivePackReplacedIsDeleted()
    {
        var now = WorldFactory.CreatedAt;
        var context = _fixture.Context;
        context.Compendium.Seed(Layered(
            Lantern,
            Layer(Core, name: Text("Old lantern")) with { RetiredAt = now },
            Layer(Handbook, name: Text("Lantern"))));
        await context.ContentPacks.SaveAsync(NamingPack(Core, ("sparks", "Embers", "Glut")).Retire(now), Token);
        await _fixture.NameValuesAsync(Handbook, ("sparks", "Sparks", "Funken"));
        var character = _fixture.Finished();
        character.ChangePlay($$"""{"inventory": {"lantern": {"entry": "{{Lantern}}", "quantity": 1} } }""", now);
        context.CurrentUser.IsAdministrator.Returns(true);

        var before = JsonSerializer.Serialize(await _fixture.GetAsync(character));
        var cleanup = await CleanupScenario.DeleteAsync(context, new RecordingLogger<RemovedContentCleanup>(), new ContentToDelete(null, Core));
        var after = JsonSerializer.Serialize(await _fixture.GetAsync(character));

        Assert.Equal((1, 0), (cleanup.Deleted, cleanup.Kept));
        Assert.Null(await context.ContentPacks.FindByIdAsync(ContentPackId.From(Core), Token));
        Assert.Contains("\"Lantern\"", before, StringComparison.Ordinal);
        Assert.Contains("\"Sparks\"", before, StringComparison.Ordinal);
        Assert.Equal(before, after);
    }
}
