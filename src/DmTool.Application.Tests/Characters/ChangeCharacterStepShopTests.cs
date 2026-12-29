using DmTool.Application.Characters;
using DmTool.Application.Characters.Workflows;
using DmTool.Application.Exceptions;
using DmTool.Domain.Characters;
using static DmTool.Application.Tests.Characters.CharacterWorkflowFixture;

namespace DmTool.Application.Tests.Characters;

public sealed class ChangeCharacterStepShopTests
{
    private const string Overspent = "The purchases cost more than the money of the character, remove some of them.";

    private readonly CharacterWorkflowFixture _fixture = new();

    public ChangeCharacterStepShopTests() => _fixture.OptionsByStep["gear"] = Shop;

    [Fact]
    public async Task BuysByThePieceAndInBundlesAndReturnsIt()
    {
        var character = _fixture.Start(stepId: "gear");

        var bought = await BuyAsync(character, new(Arrow, 3), new(Arrow, 20, 20));

        Assert.Equal(["Bought 3 x Arrow", "Bought 20 x Arrow"], bought.Changed);
        Assert.Empty(bought.Problems);
        Assert.Equal(
            $$"""[{"id":"{{Arrow}}","as":"purchased","quantity":3},{"id":"{{Arrow}}","as":"purchased","quantity":20,"bundle":20}]""",
            Entries(character));

        var returned = await BuyAsync(character, new StepPurchaseChange(Arrow, 0, 20));

        Assert.Equal(["Returned Arrow"], returned.Changed);
        Assert.Equal($$"""[{"id":"{{Arrow}}","as":"purchased","quantity":3}]""", Entries(character));
    }

    [Fact]
    public async Task ABundleOfNothingIsNoBundle()
    {
        var character = _fixture.Start(stepId: "gear");

        await BuyAsync(character, new StepPurchaseChange(Arrow, 2, 0));

        Assert.Equal($$"""[{"id":"{{Arrow}}","as":"purchased","quantity":2}]""", Entries(character));
    }

    [Theory]
    [InlineData(null, "'Arrow' was not bought without a bundle. It is held in bundles of 20.")]
    [InlineData(10L, "'Arrow' was not bought in bundles of 10. It is held in bundles of 20.")]
    public async Task ReturningWhatIsHeldOtherwiseNamesTheBundles(long? bundle, string reason)
    {
        var character = _fixture.Start(stepId: "gear");
        await BuyAsync(character, new StepPurchaseChange(Arrow, 20, 20));

        await AssertRefusedAsync(character, new(Arrow, 0, bundle), reason);
    }

    [Fact]
    public async Task ReturningWhatWasNeverBoughtIsRefused() =>
        await AssertRefusedAsync(
            _fixture.Start(stepId: "gear"),
            new("orchard-game:goods:ghost", 0),
            "'orchard-game:goods:ghost' was not bought without a bundle. Nothing of it is bought.");

    [Theory]
    [InlineData(6L, null, Overspent)]
    [InlineData(30L, 20L, "The shop does not sell 30 of 'orchard-game:goods:arrow', only multiples of 20.")]
    [InlineData(1L, 5L, "The shop does not sell 'orchard-game:goods:arrow' in bundles of 5.")]
    public async Task APurchaseIsRefused(long quantity, long? bundle, string reason) =>
        await AssertRefusedAsync(_fixture.Start(stepId: "gear"), new(Arrow, quantity, bundle), reason);

    [Fact]
    public async Task AnOverspentDraftIsReducedStepByStepButNeverRaised()
    {
        var character = _fixture.Start(
            State($$"""[{"id":"{{Arrow}}","as":"purchased","quantity":9}]"""), stepId: "gear");

        var reduced = await BuyAsync(character, new StepPurchaseChange(Arrow, 7));

        Assert.Equal([new StepIssue(Overspent)], reduced.Problems);
        Assert.Contains("\"quantity\":7", Entries(character), StringComparison.Ordinal);
        await AssertRefusedAsync(character, new(Arrow, 8), Overspent);
        Assert.Empty((await BuyAsync(character, new StepPurchaseChange(Arrow, 5))).Problems);
    }

    private Task<CharacterStepChangeResponse> BuyAsync(Character character, params StepPurchaseChange[] purchases) =>
        _fixture.ChangeAsync(character, "gear", new CharacterStepChanges(Purchases: purchases));

    private async Task AssertRefusedAsync(Character character, StepPurchaseChange purchase, string reason)
    {
        var before = Entries(character);

        var refused = await Assert.ThrowsAsync<InvalidInputException>(() => BuyAsync(character, purchase));

        Assert.Equal(reason, refused.Message);
        Assert.Equal(before, Entries(character));
    }

    private static string Entries(Character character) => DraftOf(character)["entries"]!.ToJsonString();
}
