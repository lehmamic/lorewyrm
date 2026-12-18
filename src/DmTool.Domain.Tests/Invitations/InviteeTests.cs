using DmTool.Domain.Invitations;
using DmTool.Domain.Users;

namespace DmTool.Domain.Tests.Invitations;

public sealed class InviteeTests
{
    [Fact]
    public void NormalizesAnEmail() => Assert.Equal("ada@example.com", Invitee.ForEmail("  Ada@Example.COM ").Email);

    [Theory]
    [InlineData("")]
    [InlineData("ada")]
    [InlineData("@example.com")]
    [InlineData("ada@")]
    [InlineData("a@b@c")]
    [InlineData("ada lovelace@example.com")]
    [InlineData("cleo@example.com,")]
    [InlineData("<cleo@example.com>")]
    [InlineData("mailto:cleo@example.com")]
    [InlineData("a..b@example.com")]
    [InlineData("cleo.@example.com")]
    public void RejectsAMalformedEmail(string email) => Assert.Throws<DomainException>(() => Invitee.ForEmail(email));

    [Theory]
    [InlineData("o'neil+x@example.com")]
    [InlineData("cléo@exämple.com")]
    public void AcceptsAnUnusualEmail(string email) => Assert.Equal(email, Invitee.ForEmail(email).Email);

    [Fact]
    public void RejectsAnEmptyName() => Assert.Throws<DomainException>(() => Invitee.ForName("  "));

    [Fact]
    public void OnlyTheInvitedUserMayAcceptAUserInvitation()
    {
        var user = UserId.New();

        Assert.True(Invitee.ForUser(user).MayAccept(user));
        Assert.False(Invitee.ForUser(user).MayAccept(UserId.New()));
        Assert.True(Invitee.ForEmail("ada@example.com").MayAccept(UserId.New()));
        Assert.True(Invitee.ForName("Ada").MayAccept(UserId.New()));
    }

    [Fact]
    public void CreatesUnguessableTokens()
    {
        var tokens = Enumerable.Range(0, 100).Select(_ => InvitationToken.New()).ToHashSet();

        Assert.Equal(100, tokens.Count);
        Assert.All(tokens, token => Assert.Equal(43, token.Value.Length));
        Assert.False(InvitationToken.TryFrom("short", out _));
    }
}
