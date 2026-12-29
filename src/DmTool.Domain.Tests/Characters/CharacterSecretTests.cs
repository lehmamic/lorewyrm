using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Notifications;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Domain.Tests.Characters;

public sealed class CharacterSecretTests
{
    private static readonly Instant Now = WorldFactory.CreatedAt;
    private static readonly CharacterSecretContent Heir = new("The heir", "I am the lost heir.");

    private readonly CampaignId _campaign = CampaignId.New();
    private readonly Character _character;

    public CharacterSecretTests()
    {
        _character = Character.Start(
            _campaign, UserId.New(), RuleSystemCatalog.DnD2024, "create", "class", "{}", StateVersions.Current, Now);
    }

    [Fact]
    public void ANewSecretIsPrivateAndTrimmed()
    {
        var secret = Create(new CharacterSecretContent("  The heir ", "   "));

        Assert.Equal(new CharacterSecretContent("The heir", null), secret.Content);
        Assert.False(secret.IsReleasedIn(_character));
    }

    [Theory]
    [InlineData(0, 0, false)]
    [InlineData(1, 0, true)]
    [InlineData(CharacterSecret.TitleMaxLength, CharacterSecret.TextMaxLength, true)]
    [InlineData(CharacterSecret.TitleMaxLength + 1, 0, false)]
    [InlineData(1, CharacterSecret.TextMaxLength + 1, false)]
    public void TheTitleIsRequiredAndBothHaveALimit(int titleLength, int textLength, bool isValid)
    {
        var content = new CharacterSecretContent(new string('q', titleLength), new string('q', textLength));
        var secret = Create(Heir);

        var failures = new[]
        {
            Record.Exception(() => Create(content)),
            Record.Exception(() => secret.Change(content, Now)),
        };

        Assert.All(failures, failure => Assert.Equal(isValid, failure is null));
        Assert.All(failures.OfType<DomainException>(), failure =>
            Assert.DoesNotContain("qq", failure.Message, StringComparison.Ordinal));
    }

    [Fact]
    public void NothingPrintsTheContent()
    {
        foreach (var printed in new[] { $"{Heir}", $"{Create(Heir)}" })
        {
            Assert.DoesNotContain("heir", printed, StringComparison.OrdinalIgnoreCase);
        }
    }

    [Fact]
    public void AReleaseHoldsOnlyForTheAssignmentItWasMadeIn()
    {
        var secret = Create(Heir);
        secret.ReleaseIn(_character, Now);
        Assert.True(secret.IsReleasedIn(_character));

        _character.LeaveCampaign(Now);
        Assert.False(secret.IsReleasedIn(_character));

        _character.SaveDraft("class", "{}", "Mira", Now);
        _character.CompleteWorkflow(Now);
        _character.AssignTo(_campaign, RuleSystemCatalog.DnD2024, 1, Now + Duration.FromHours(1));
        Assert.False(secret.IsReleasedIn(_character));
    }

    [Fact]
    public void WithoutACampaignNothingIsReleased()
    {
        var secret = Create(Heir);
        _character.LeaveCampaign(Now);

        Assert.Throws<DomainException>(() => secret.ReleaseIn(_character, Now));
        Assert.False(secret.IsReleasedIn(_character));
    }

    [Fact]
    public void ADeletedSecretOnlyComesBackOrLosesItsRelease()
    {
        var secret = Create(Heir);
        secret.ReleaseIn(_character, Now);
        secret.Delete(Now);

        Assert.Throws<DomainException>(() => secret.Change(Heir, Now));
        Assert.Throws<DomainException>(() => secret.ReleaseIn(_character, Now));
        Assert.Throws<DomainException>(() => secret.Delete(Now));

        secret.EndRelease(Now);
        secret.Restore(Now);
        Assert.False(secret.IsDeleted);
        Assert.False(secret.IsReleasedIn(_character));
    }

    [Fact]
    public void ACopyIsPrivate()
    {
        var secret = Create(Heir);
        secret.ReleaseIn(_character, Now);
        var target = CharacterId.New();

        var copy = secret.CopyTo(target);

        Assert.Equal((target, secret.AuthorId, Heir, null), (copy.CharacterId, copy.AuthorId, copy.Content, copy.Release));
        Assert.NotEqual(secret.Id, copy.Id);
    }

    [Fact]
    public void AReleasedSecretIsNeverAMail() => Assert.False(NotificationKind.SecretReleased.HasMail());

    private CharacterSecret Create(CharacterSecretContent content) =>
        CharacterSecret.Create(_character.Id, UserId.New(), content, Now);
}
