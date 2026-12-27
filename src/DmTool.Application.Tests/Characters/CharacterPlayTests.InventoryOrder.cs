using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Exceptions;

namespace DmTool.Application.Tests.Characters;

public sealed partial class CharacterPlayTests
{
    [Fact]
    public async Task AnOrderOfTheInventoryIsReplacedWholeWithoutACalculation()
    {
        var character = Finished(calculation: Calculation(Stats));
        await PatchAsync(character, """{"inventoryOrder":["rope","robe"]}""");

        var changed = await PatchAsync(character, """{"inventoryOrder":["robe"]}""");

        AssertJson("""{"inventoryOrder":["robe"]}""", changed.Play!);
        Assert.Empty(Calls(PluginOperation.DeriveStats));
    }

    [Fact]
    public async Task WhileABookIsMissingTheOrderStillChanges()
    {
        var character = Finished(Surveyor, Calculation(Stats));
        _context.SourceAccess.UnlockedBooks.Clear();

        var changed = await PatchAsync(character, """{"inventoryOrder":["robe"]}""");

        AssertJson("""{"inventoryOrder":["robe"]}""", changed.Play!);
    }

    [Theory]
    [InlineData("""{"inventoryOrder":["robe","robe"]}""")]
    [InlineData("""{"inventoryOrder":["Robe"]}""")]
    [InlineData("""{"inventoryOrder":{"robe":1}}""")]
    public async Task AnOrderThatIsNoListOfDifferentIdsIsRefused(string patch)
    {
        var character = Finished();

        await Assert.ThrowsAsync<InvalidInputException>(() => PatchAsync(character, patch));

        Assert.Null(character.Play);
    }
}
