using DmTool.Domain.Authorization;

namespace DmTool.Domain.Tests.Authorization;

public sealed class GameMasterSecretTests
{
    private static readonly GameMasterSecret<string> Secret = new("The innkeeper is a dragon.");

    [Fact]
    public void IsRevealedToGameMasters() => Assert.Equal(Secret.Value, Secret.RevealTo(CampaignRole.GameMaster));

    [Fact]
    public void IsHiddenFromPlayers() => Assert.Null(Secret.RevealTo(CampaignRole.Player));

    [Fact]
    public void IsHiddenFromNonMembers() => Assert.Null(Secret.RevealTo(null));

    [Fact]
    public void DoesNotPrintTheValue()
    {
        Assert.DoesNotContain(Secret.Value, Secret.ToString());
        Assert.DoesNotContain(Secret.Value, $"{Secret}");
    }
}
