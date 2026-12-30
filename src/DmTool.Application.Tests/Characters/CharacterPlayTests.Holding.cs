using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Characters;
using DmTool.Application.Exceptions;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Testing;

namespace DmTool.Application.Tests.Characters;

public sealed partial class CharacterPlayTests
{
    private const string Called = """{"holding":{"called":1}}""";
    private const string Taken = """{"holding":{"turns":{"1":{"days":7}}}}""";

    private static string Facility(string entry) =>
        """{"holding":{"facilities":{"forge-1":{"entry":"ENTRY","size":{"id":"small","name":{"en":"Small"}}}}}}"""
            .Replace("ENTRY", entry, StringComparison.Ordinal);

    [Fact]
    public async Task AFacilityIsKeptWithThePlayValuesWithoutACalculation()
    {
        var character = Finished(calculation: Calculation(Stats));

        var changed = await PatchAsync(character, Facility(Robe));

        AssertJson(Facility(Robe), changed.Play!);
        Assert.Empty(Calls(PluginOperation.DeriveStats));
    }

    [Fact]
    public async Task OnlyOpenEntriesBecomeFacilities()
    {
        var character = Finished();
        _context.SourceAccess.UnlockedBooks.Clear();

        await Assert.ThrowsAsync<CharacterOptionLockedException>(() => PatchAsync(character, Facility(BookArmor)));

        Assert.Null(character.Play);
    }

    [Theory]
    [InlineData(Called)]
    [InlineData("""{"holding":null}""")]
    public async Task APlayerDoesNotChangeTheCalledTurnsInACampaign(string patch)
    {
        var character = Finished();
        character.ChangePlay("""{"holding":{"called":2}}""", WorldFactory.CreatedAt);

        await Assert.ThrowsAsync<AccessDeniedException>(() => PatchAsync(character, patch));

        AssertJson("""{"holding":{"called":2}}""", character.Play!);
    }

    [Fact]
    public async Task APlayerTakesATurnOnceTheGameMasterHasCalledIt()
    {
        var character = Finished();
        await Assert.ThrowsAsync<InvalidInputException>(() => PatchAsync(character, Taken));

        _context.SignedIn = _gameMaster;
        await PatchAsync(character, Called);
        _context.SignedIn = _player;
        var changed = await PatchAsync(character, Taken);

        AssertJson("""{"holding":{"called":1,"turns":{"1":{"days":7}}}}""", changed.Play!);
    }

    [Fact]
    public async Task ACallMayBeWrittenAsAnyWholeNumber()
    {
        var character = Finished();
        _context.SignedIn = _gameMaster;

        await PatchAsync(character, """{"holding":{"called":1.0}}""");
        _context.SignedIn = _player;
        var changed = await PatchAsync(character, Taken);

        AssertJson("""{"holding":{"called":1.0,"turns":{"1":{"days":7}}}}""", changed.Play!);
    }

    [Fact]
    public async Task WithoutACampaignThePlayerCallsTheTurns()
    {
        var character = Finished();
        character.LeaveCampaign(WorldFactory.CreatedAt);

        var changed = await PatchAsync(character, Called);

        AssertJson(Called, changed.Play!);
    }
}
