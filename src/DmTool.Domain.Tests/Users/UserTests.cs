using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Tests.Users;

public sealed class UserTests
{
    private static readonly Instant Now = Instant.FromUtc(2026, 12, 15, 10, 0);

    [Fact]
    public void ProvisionTrimsTheValuesFromTheIdentityProvider()
    {
        var user = User.Provision("  sub-1 ", "  Ada Lovelace ", " ada@example.com ", Now);

        Assert.Equal("sub-1", user.Subject);
        Assert.Equal("Ada Lovelace", user.DisplayName);
        Assert.Equal("ada@example.com", user.Email);
        Assert.Equal(Now, user.CreatedAt);
        Assert.Null(user.UpdatedAt);
    }

    [Fact]
    public void ProvisionTurnsBlankOptionalValuesIntoNull()
    {
        var user = User.Provision("sub-1", "  ", "", Now);

        Assert.Null(user.DisplayName);
        Assert.Null(user.Email);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void ProvisionRejectsAnEmptySubject(string subject) =>
        Assert.Throws<DomainException>(() => User.Provision(subject, "Ada", null, Now));

    [Fact]
    public void ProvisionRejectsATooLongSubject() =>
        Assert.Throws<DomainException>(() =>
            User.Provision(new string('s', User.SubjectMaxLength + 1), null, null, Now));

    [Fact]
    public void ProvisionTruncatesTooLongNameAndEmail()
    {
        var user = User.Provision(
            "sub-1",
            new string('n', User.DisplayNameMaxLength + 1),
            new string('e', User.EmailMaxLength + 1),
            Now);

        Assert.Equal(new string('n', User.DisplayNameMaxLength), user.DisplayName);
        Assert.Equal(new string('e', User.EmailMaxLength), user.Email);
    }

    [Fact]
    public void SyncTruncatesTooLongNameAndEmail()
    {
        var user = User.Provision("sub-1", "Ada", "ada@example.com", Now);

        var changed = user.SyncFromIdentityProvider(
            new string('n', User.DisplayNameMaxLength + 1),
            new string('e', User.EmailMaxLength + 1),
            Now);

        Assert.True(changed);
        Assert.Equal(new string('n', User.DisplayNameMaxLength), user.DisplayName);
        Assert.Equal(new string('e', User.EmailMaxLength), user.Email);
    }

    [Theory]
    [InlineData(null, null)]
    [InlineData("  ", "")]
    public void SyncKeepsTheStoredValuesWhenTheClaimsAreMissing(string? displayName, string? email)
    {
        var user = User.Provision("sub-1", "Ada", "ada@example.com", Now);

        var changed = user.SyncFromIdentityProvider(displayName, email, Now + Duration.FromHours(1));

        Assert.False(changed);
        Assert.Equal("Ada", user.DisplayName);
        Assert.Equal("ada@example.com", user.Email);
        Assert.Null(user.UpdatedAt);
    }

    [Fact]
    public void SyncWithOnlyAnEmailChangesOnlyTheEmail()
    {
        var user = User.Provision("sub-1", "Ada", "ada@example.com", Now);

        var changed = user.SyncFromIdentityProvider(null, "ada.king@example.com", Now);

        Assert.True(changed);
        Assert.Equal("Ada", user.DisplayName);
        Assert.Equal("ada.king@example.com", user.Email);
    }

    [Fact]
    public void SyncReturnsFalseAndKeepsUpdatedAtWhenNothingChanged()
    {
        var user = User.Provision("sub-1", "Ada", "ada@example.com", Now);

        var changed = user.SyncFromIdentityProvider(" Ada ", "ada@example.com", Now + Duration.FromHours(1));

        Assert.False(changed);
        Assert.Null(user.UpdatedAt);
    }

    [Fact]
    public void SyncTakesOverChangedValuesAndSetsUpdatedAt()
    {
        var user = User.Provision("sub-1", "Ada", "ada@example.com", Now);
        var later = Now + Duration.FromHours(1);

        var changed = user.SyncFromIdentityProvider("Ada King", "ada.king@example.com", later);

        Assert.True(changed);
        Assert.Equal("Ada King", user.DisplayName);
        Assert.Equal("ada.king@example.com", user.Email);
        Assert.Equal(later, user.UpdatedAt);
    }
}
