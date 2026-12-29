using System.Globalization;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Characters;
using DmTool.Application.Exceptions;

namespace DmTool.Application.Tests.Characters;

public sealed partial class CharacterPlayTests
{
    private static string Work(string entry, int days = 5) =>
        """{"crafting":{"work-1":{"entry":"ENTRY","cost":{"amount":3,"currency":"gp"},"days":DAYS,"done":0}}}"""
            .Replace("ENTRY", entry, StringComparison.Ordinal)
            .Replace("DAYS", days.ToString(CultureInfo.InvariantCulture), StringComparison.Ordinal);

    [Fact]
    public async Task RunningWorkIsKeptWithThePlayValuesWithoutACalculation()
    {
        var character = Finished(calculation: Calculation(Stats));
        await PatchAsync(character, Work(Robe));

        var changed = await PatchAsync(character, """{"crafting":{"work-1":{"done":2,"helpers":1,"pace":[2,3]}}}""");

        AssertJson(
            Work(Robe).Replace("\"done\":0", "\"done\":2,\"helpers\":1,\"pace\":[2,3]", StringComparison.Ordinal),
            changed.Play!);
        Assert.Empty(Calls(PluginOperation.DeriveStats));
    }

    [Fact]
    public async Task WorkThatCannotGoOnIsRefused()
    {
        var character = Finished();

        await Assert.ThrowsAsync<InvalidInputException>(() => PatchAsync(character, Work(Robe, days: 0)));

        Assert.Null(character.Play);
    }

    [Fact]
    public async Task OnlyOpenEntriesAreStartedAsWork()
    {
        var character = Finished();
        _context.SourceAccess.UnlockedBooks.Clear();

        await Assert.ThrowsAsync<CharacterOptionLockedException>(() => PatchAsync(character, Work(BookArmor)));

        Assert.Null(character.Play);
    }
}
