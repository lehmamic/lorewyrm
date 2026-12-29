using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Characters.Commands.AssignCharacter;
using DmTool.Application.Characters.Commands.ChangeCharacterOwner;
using DmTool.Application.Characters.Commands.ChangeCharacterSecret;
using DmTool.Application.Characters.Commands.CreateCharacterSecret;
using DmTool.Application.Characters.Commands.DeleteCharacter;
using DmTool.Application.Characters.Commands.DeleteCharacterSecret;
using DmTool.Application.Characters.Commands.RemoveCharacterFromCampaign;
using DmTool.Application.Characters.Commands.RestoreCharacter;
using DmTool.Application.Characters.Commands.RestoreCharacterSecret;
using DmTool.Application.Characters.Commands.SetCharacterSecretRelease;
using DmTool.Application.Characters.Commands.TransferCharacter;
using DmTool.Application.Characters.Queries.ListCharacterSecrets;
using DmTool.Application.Characters.Secrets;
using DmTool.Application.Exceptions;
using DmTool.Application.Notifications;
using DmTool.Application.Notifications.Commands.RestoreNotifications;
using DmTool.Domain;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Notifications;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Testing;
using Microsoft.Extensions.Logging;
using NodaTime;
using NSubstitute;
using NSubstitute.ExceptionExtensions;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Characters;

public sealed class CharacterSecretTests
{
    private const string Title = "The heir";
    private const string Text = "I am the lost heir.";

    private readonly HandlerContext _context = new();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _partner = UserId.New();
    private readonly UserId _owner = UserId.New();
    private readonly UserId _fellow = UserId.New();
    private readonly UserId _stranger = UserId.New();
    private readonly World _world;
    private readonly Campaign _campaign;
    private readonly Campaign _elsewhere;
    private readonly Character _character;

    public CharacterSecretTests()
    {
        _world = _context.Has(WorldFactory.Own(_gameMaster));
        _elsewhere = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(_world, _gameMaster, "Second Table"),
            CampaignMembers.StartedBy(_gameMaster).With(_owner, CampaignRole.Player)));
        _campaign = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(_world, _gameMaster),
            CampaignMembers.StartedBy(_gameMaster)
                .With(_partner, CampaignRole.GameMaster)
                .With(_owner, CampaignRole.Player)
                .With(_fellow, CampaignRole.Player)));
        _context.Has(Plugin("1.0.0"));

        _character = Character.StartForCampaign(
            _campaign.Id, _owner, _campaign.RuleSystemId, "creation", "class", "{}", StateVersions.Current, Now);
        _character.SaveDraft("class", """{"level":3}""", "Mira", Now);
        _character.CompleteWorkflow(Now);
        _context.Characters.AddAsync(_character, Token);
        _context.SignedIn = _owner;
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private Instant Now => _context.Clock.GetCurrentInstant();

    [Fact]
    public async Task APrivateSecretIsReadByItsAuthorOnly()
    {
        var created = await CreateAsync();

        Assert.Equal(
            (new CharacterSecretContent(Title, Text), false, true, true),
            (created.Content, created.IsReleased, created.ViewerIsAuthor, created.ViewerCanRelease));
        Assert.Equal(created, Assert.Single(await ListAsync(_owner)));
        await AssertHiddenAsync(_gameMaster, _partner, _fellow);
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => ListAsync(_stranger));
        Assert.Empty(_context.Notifications.All);
    }

    [Fact]
    public async Task AReleasedSecretIsReadByTheGameMastersToo()
    {
        var secret = await CreateAsync();
        await ReleaseAsync(secret);

        foreach (var gameMaster in new[] { _gameMaster, _partner })
        {
            var seen = Assert.Single(await ListAsync(gameMaster));
            Assert.Equal(
                (Text, true, false, false), (seen.Content.Text, seen.IsReleased, seen.ViewerIsAuthor, seen.ViewerCanRelease));
        }

        await AssertHiddenAsync(_fellow);

        Assert.False((await WithdrawAsync(secret)).IsReleased);
        await AssertHiddenAsync(_gameMaster, _partner, _fellow);
    }

    [Fact]
    public async Task TheSecretsAreListedOldestFirst()
    {
        await CreateAsync("First");
        _context.Clock.Advance(Duration.FromMinutes(1));
        await CreateAsync("Second");

        Assert.Equal(["First", "Second"], (await ListAsync(_owner)).Select(secret => secret.Content.Title));
    }

    [Fact]
    public async Task AnAdministratorGetsNothingSpecial()
    {
        var secret = await CreateAsync();
        await ReleaseAsync(secret);
        _context.CurrentUser.IsAdministrator.Returns(true);

        await AssertHiddenAsync(_fellow);
        await AssertChangesNothingAsync(_fellow, secret);
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => ListAsync(_stranger));
        await AssertChangesNothingAsync(_stranger, secret);
        _context.SignedIn = _stranger;
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => CreateAsync());
    }

    [Fact]
    public async Task NobodyButTheAuthorChangesASecretOrLearnsThatItExists()
    {
        var secret = await CreateAsync();

        await AssertChangesNothingAsync(_gameMaster, secret);
        await AssertChangesNothingAsync(_fellow, secret);
        await AssertChangesNothingAsync(_stranger, secret);
        await ReleaseAsync(secret);
        await AssertChangesNothingAsync(_gameMaster, secret);
    }

    [Fact]
    public async Task OnlyThePlayerOfTheCharacterWritesASecret()
    {
        foreach (var user in new[] { _gameMaster, _fellow })
        {
            _context.SignedIn = user;
            await Assert.ThrowsAsync<AccessDeniedException>(() => CreateAsync());
        }

        _context.SignedIn = _stranger;
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => CreateAsync());

        _context.SignedIn = _owner;
        _character.Delete(Now);
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => CreateAsync());
    }

    [Fact]
    public async Task TheAuthorChangesDeletesAndRestores()
    {
        var secret = await CreateAsync();

        await ChangeAsync(secret, "The twin", null);
        Assert.Equal(new CharacterSecretContent("The twin", null), Assert.Single(await ListAsync(_owner)).Content);

        await DeleteAsync(secret);
        Assert.Empty(await ListAsync(_owner));
        await Assert.ThrowsAsync<DomainException>(() => ChangeAsync(secret, Title, Text));

        await RestoreAsync(secret);
        Assert.Equal("The twin", Assert.Single(await ListAsync(_owner)).Content.Title);
    }

    [Fact]
    public async Task ANewOwnerGetsNoPrivateSecretAndStillReadsTheReleasedOnes()
    {
        var hidden = await CreateAsync("Hidden");
        var released = await CreateAsync("Released");
        await ReleaseAsync(released);

        await ChangeOwnerAsync(_gameMaster);

        Assert.Equal(["Released"], (await ListAsync(_gameMaster)).Select(secret => secret.Content.Title));
        await AssertChangesNothingAsync(_gameMaster, hidden);
        await AssertChangesNothingAsync(_gameMaster, released);
        Assert.Equal(
            [("Hidden", false, false), ("Released", true, false)],
            (await ListAsync(_owner)).Select(secret => (secret.Content.Title!, secret.IsReleased, secret.ViewerCanRelease)));
        await AssertHiddenAsync(_fellow);
    }

    [Fact]
    public async Task AnAuthorWhoIsNoLongerTheOwnerWithdrawsAndDeletesButReleasesNothing()
    {
        var hidden = await CreateAsync("Hidden");
        var released = await CreateAsync("Released");
        await ReleaseAsync(released);
        await ChangeOwnerAsync(_gameMaster);
        _context.SignedIn = _owner;

        await Assert.ThrowsAsync<InvalidInputException>(() => ReleaseAsync(hidden));
        await Assert.ThrowsAsync<AccessDeniedException>(() => CreateAsync());
        await ChangeAsync(hidden, "Still mine", null);
        await WithdrawAsync(released);
        await AssertHiddenAsync(_gameMaster);
        await DeleteAsync(hidden);

        Assert.Equal(["Released"], (await ListAsync(_owner)).Select(secret => secret.Content.Title));
    }

    [Fact]
    public async Task ACopyOfTheOwnerHasTheSecretsAndTheyArePrivate()
    {
        await ReleaseAsync(await CreateAsync("First"));
        _context.Clock.Advance(Duration.FromMinutes(1));
        await CreateAsync("Second");
        await DeleteAsync(await CreateAsync("Deleted"));

        var copy = await TransferAsync();

        Assert.Equal(
            [("First", false), ("Second", false)],
            (await ListAsync(_owner, copy)).Select(secret => (secret.Content.Title!, secret.IsReleased)));
        Assert.Empty(await ListAsync(_gameMaster, copy));
        Assert.Single(await ListAsync(_gameMaster));
        Assert.Equal(2, (await ListAsync(_owner)).Count);
    }

    [Fact]
    public async Task ACopyOfTheGameMasterHasNoSecrets()
    {
        await ReleaseAsync(await CreateAsync());
        _context.SignedIn = _gameMaster;

        var copy = await TransferAsync();

        Assert.Empty(await ListAsync(_gameMaster, copy));
        Assert.Empty(await ListAsync(_owner, copy));
    }

    [Fact]
    public async Task AnotherCampaignMakesEverySecretPrivateAgain()
    {
        await ReleaseAsync(await CreateAsync());

        await AssignAsync(_elsewhere);

        Assert.False(Assert.Single(await ListAsync(_owner)).IsReleased);
        await AssertHiddenAsync(_gameMaster);
        Assert.Empty(_context.Notifications.All);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task LeavingAndComingBackAtOnceLeavesTheSecretsPrivate(bool isDeletedMeanwhile)
    {
        var secret = await CreateAsync();
        await ReleaseAsync(secret);
        var assignment = _character.OpenAssignment;
        if (isDeletedMeanwhile)
        {
            await DeleteAsync(secret);
        }

        await LeaveAsync();
        Assert.Empty(_context.Notifications.All);
        _context.Clock.Advance(Duration.FromMinutes(1));
        await AssignAsync(_campaign);
        await RestoreAsync(secret);

        Assert.Equal(assignment, _character.OpenAssignment);
        Assert.False(Assert.Single(await ListAsync(_owner)).IsReleased);
        await AssertHiddenAsync(_gameMaster);
        Assert.Empty(_context.Notifications.All);
    }

    [Fact]
    public async Task TheSameCampaignAgainKeepsTheRelease()
    {
        await ReleaseAsync(await CreateAsync());

        await AssignAsync(_campaign);

        Assert.Single(await ListAsync(_gameMaster));
        Assert.Equal(2, _context.Notifications.All.Count);
    }

    [Fact]
    public async Task AFailureWhileLeavingLeavesTheSecretsPrivate()
    {
        var secret = await CreateAsync();
        await ReleaseAsync(secret);
        _context.Characters.FailingSaves.Enqueue(_character);

        await Assert.ThrowsAsync<InvalidOperationException>(LeaveAsync);

        Assert.Null((await _context.Secrets.FindByIdAsync(CharacterSecretId.From(secret.Id), Token))!.Release);
        Assert.Empty(_context.Notifications.All);
    }

    [Fact]
    public async Task ARefusedMoveKeepsTheRelease()
    {
        await ReleaseAsync(await CreateAsync());
        _character.ChangeStatus(CharacterStatus.Retired, Now);

        await Assert.ThrowsAsync<DomainException>(() => AssignAsync(_elsewhere));

        Assert.Single(await ListAsync(_gameMaster));
        Assert.NotEmpty(_context.Notifications.All);
    }

    [Fact]
    public async Task WithoutALiveCampaignNothingIsReleased()
    {
        var secret = await CreateAsync();
        await LeaveAsync();

        await Assert.ThrowsAsync<InvalidInputException>(() => ReleaseAsync(secret));
        Assert.False(Assert.Single(await ListAsync(_owner)).ViewerCanRelease);
    }

    [Fact]
    public async Task EveryOtherGameMasterIsNotifiedOnceWithoutTheContentAndWithoutAMail()
    {
        var secret = await CreateAsync();

        await ReleaseAsync(secret);
        await ReleaseAsync(secret);
        await ChangeAsync(secret, Title, "Changed");

        AssertNotified(_gameMaster, _partner);
        Assert.All(_context.Notifications.All, notification =>
        {
            Assert.Equal(
                (NotificationKind.SecretReleased, _campaign.Id, null, _owner),
                (notification.Kind, notification.CampaignId, notification.SessionId, notification.ActorId));
            Assert.Equal(new NotificationSecret(_character.Id, CharacterSecretId.From(secret.Id)), notification.Secret);
        });
        Assert.Empty(_context.SessionMails.Recipients);
        Assert.Empty(_context.Mails);
    }

    [Fact]
    public async Task AGameMasterWhoPlaysACharacterIsNotNotifiedOfTheOwnSecret()
    {
        await ChangeOwnerAsync(_partner);
        _context.SignedIn = _partner;

        await ReleaseAsync(await CreateAsync());

        AssertNotified(_gameMaster);
    }

    [Fact]
    public async Task ThePrivateSecretLeavesNoNotificationBehind()
    {
        var kept = await CreateAsync("Kept");
        await ReleaseAsync(kept);
        var secret = await CreateAsync();

        await ReleaseAsync(secret);
        Assert.Equal(4, _context.Notifications.All.Count);
        await WithdrawAsync(secret);
        AssertNotified(_gameMaster, _partner);

        await ReleaseAsync(secret);
        await DeleteAsync(secret);
        AssertNotified(_gameMaster, _partner);

        await RestoreAsync(secret);
        await RestoreAsync(secret);
        Assert.Equal(4, _context.Notifications.All.Count);
        Assert.Equal(2, (await ListAsync(_gameMaster)).Count);
    }

    [Fact]
    public async Task ADeletedNotificationOfAWithdrawnSecretDoesNotComeBack()
    {
        var secret = await CreateAsync();
        await ReleaseAsync(secret);
        var mine = _context.Notifications.All.Single(notification => notification.RecipientId == _gameMaster).Id;
        await _context.Notifications.DeleteAsync(_gameMaster, null, Now, Token);

        await WithdrawAsync(secret);

        _context.SignedIn = _gameMaster;
        Assert.Empty(await new RestoreNotificationsCommandHandler(_context.Notifications, _context.CurrentUser)
            .Handle(new RestoreNotificationsCommand([mine]), Token));
    }

    [Fact]
    public async Task TheNotificationCenterNamesTheCharacterAndTheListOfOlderClientsLeavesItOut()
    {
        _context.Has(new User(_owner, "gus", "Gus", null, Now, null));
        await ReleaseAsync(await CreateAsync());
        _context.SignedIn = _gameMaster;

        var center = await Responses.GetCenterAsync(30, Token);

        var shown = Assert.Single(center.Notifications);
        Assert.Equal((1, 1), (center.TotalCount, center.UnreadCount));
        Assert.Null(shown.Session);
        Assert.Equal(new NotificationCharacterResponse(_character.Id.Value, "Mira", false), shown.Character);
        Assert.Equal("Gus", shown.ActorName);
        Assert.DoesNotContain("heir", shown.ToString(), StringComparison.OrdinalIgnoreCase);
        Assert.Empty(await Responses.ListMineAsync(Token));
    }

    [Fact]
    public async Task ANotificationThatOutlivesTheReleaseIsNeitherShownNorCounted()
    {
        var secret = await CreateAsync();
        await ReleaseAsync(secret);
        await AssertCenterShowsAsync(1, _gameMaster, _partner);
        await _context.Notifications.AddAsync(
            [
                Notification.CreateForSecret(
                    _fellow, _campaign.Id, new NotificationSecret(_character.Id, CharacterSecretId.From(secret.Id)), _owner, Now),
            ],
            Token);
        await AssertCenterShowsAsync(0, _fellow);

        await KeepingNotificationsAsync(() => WithdrawAsync(secret));
        await AssertCenterShowsAsync(0, _gameMaster, _partner);

        await ReleaseAsync(secret);
        await KeepingNotificationsAsync(() => DeleteAsync(secret));
        await AssertCenterShowsAsync(0, _gameMaster, _partner);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ANotificationThatOutlivesTheStayInTheCampaignIsNotShown(bool isReleasedElsewhere)
    {
        var secret = await CreateAsync();
        await ReleaseAsync(secret);

        await KeepingNotificationsAsync(async () =>
        {
            await LeaveAsync();
            if (isReleasedElsewhere)
            {
                await AssignAsync(_elsewhere);
                await ReleaseAsync(secret);
            }
        });

        Assert.All(_context.Notifications.All, notification => Assert.Equal(_campaign.Id, notification.CampaignId));
        await AssertCenterShowsAsync(0, _gameMaster, _partner);
    }

    [Fact]
    public async Task AGameMasterWhoBecameAPlayerIsNoLongerShownTheNotification()
    {
        await ReleaseAsync(await CreateAsync());
        _context.Has(CampaignFactory.With(
            _campaign,
            CampaignMembers.StartedBy(_gameMaster).With(_partner, CampaignRole.Player).With(_owner, CampaignRole.Player)));

        await AssertCenterShowsAsync(0, _partner);
        await AssertCenterShowsAsync(1, _gameMaster);
    }

    [Fact]
    public async Task ADeletedCampaignShowsNothingToItsGameMastersUntilItIsRestored()
    {
        await ReleaseAsync(await CreateAsync());
        await ChangeOwnerAsync(_partner);
        _campaign.Delete(Now);

        await AssertHiddenAsync(_partner);
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => ListAsync(_gameMaster));
        await AssertCenterShowsAsync(0, _gameMaster, _partner);

        _campaign.Restore(_world, Now);
        Assert.Single(await ListAsync(_gameMaster));
    }

    [Fact]
    public async Task TheAuthorIsNotToldThatASecretIsSharedInADeletedCampaign()
    {
        await ReleaseAsync(await CreateAsync());

        _campaign.Delete(Now);
        var secret = Assert.Single(await ListAsync(_owner));
        Assert.Equal((false, false), (secret.IsReleased, secret.ViewerCanRelease));

        _campaign.Restore(_world, Now);
        Assert.True(Assert.Single(await ListAsync(_owner)).IsReleased);
    }

    [Fact]
    public async Task TheSecretsExpireWithTheDeletedCharacterAndComeBackWithIt()
    {
        await ReleaseAsync(await CreateAsync());

        await DeleteCharacterAsync();
        Assert.Equal(_character.DeletedAt, _context.Secrets.DeletedCharacters[_character.Id]);

        await RestoreCharacterAsync();
        Assert.Empty(_context.Secrets.DeletedCharacters);
        Assert.Single(await ListAsync(_gameMaster));
    }

    [Fact]
    public async Task AFailureNeverLetsTheSecretsOfALivingCharacterExpire()
    {
        await CreateAsync();
        _context.Characters.FailingSaves.Enqueue(_character);
        await Assert.ThrowsAsync<InvalidOperationException>(DeleteCharacterAsync);
        Assert.Empty(_context.Secrets.DeletedCharacters);

        _character.Restore(Now);
        await DeleteCharacterAsync();
        _context.Characters.FailingSaves.Enqueue(_character);
        await Assert.ThrowsAsync<InvalidOperationException>(RestoreCharacterAsync);
        Assert.Empty(_context.Secrets.DeletedCharacters);
    }

    [Fact]
    public async Task ACopyThatCannotBeSavedLeavesNoSecrets()
    {
        await CreateAsync();
        var characters = Substitute.For<ICharacterRepository>();
        characters.AddAsync(_character, Token).ThrowsAsyncForAnyArgs(new InvalidOperationException("The database is gone."));

        await Assert.ThrowsAsync<InvalidOperationException>(() => TransferAsync(characters));

        Assert.Equal(1, _context.Secrets.Count);
    }

    [Fact]
    public async Task AFailedNotificationKeepsTheReleaseAndIsLoggedWithoutTheSecret()
    {
        var secret = await CreateAsync();
        _context.Notifications.IsBroken = true;

        Assert.True((await ReleaseAsync(secret)).IsReleased);

        var (level, message) = Assert.Single(_context.SecretNotifierLog.Entries);
        Assert.Equal(LogLevel.Error, level);
        foreach (var hidden in new[] { Title, Text, $"{secret.Id}", $"{_character.Id.Value}" })
        {
            Assert.DoesNotContain(hidden, message, StringComparison.OrdinalIgnoreCase);
        }
    }

    [Fact]
    public async Task ThereIsALimitOfLiveSecrets()
    {
        var first = await CreateAsync();
        await DeleteAsync(first);
        for (var count = 0; count < CharacterSecret.MaxPerAuthor; count++)
        {
            await CreateAsync();
        }

        await Assert.ThrowsAsync<InvalidInputException>(() => CreateAsync());
        await Assert.ThrowsAsync<InvalidInputException>(() => RestoreAsync(first));
    }

    [Fact]
    public async Task NoMessageAndNoResponsePrintsTheContent()
    {
        var content = new CharacterSecretContent(Title, Text);
        var id = CharacterSecretId.New();

        foreach (object printed in new object[]
                 {
                     new CreateCharacterSecretCommand(_character.Id, content),
                     new ChangeCharacterSecretCommand(id, content),
                     await CreateAsync(),
                 })
        {
            Assert.DoesNotContain("heir", printed.ToString(), StringComparison.OrdinalIgnoreCase);
        }
    }

    private void AssertNotified(params UserId[] recipients) =>
        Assert.Equivalent(
            recipients, _context.Notifications.All.Select(notification => notification.RecipientId), strict: true);

    private NotificationResponses Responses =>
        new(
            _context.Notifications, _context.Campaigns, _context.Sessions, _context.Characters, _context.CharacterSecrets,
            _context.Users, _context.CurrentUser, _context.Policy);

    private async Task AssertCenterShowsAsync(int count, params UserId[] viewers)
    {
        var signedIn = _context.SignedIn;
        foreach (var viewer in viewers)
        {
            _context.SignedIn = viewer;
            var center = await Responses.GetCenterAsync(30, Token);
            Assert.Equal((count, count, count), (center.Notifications.Count, center.TotalCount, center.UnreadCount));
        }

        _context.SignedIn = signedIn;
    }

    // As if the change ran on a replica that saved it between the release and its notification
    private async Task KeepingNotificationsAsync(Func<Task> change)
    {
        Notification[] kept = [.. _context.Notifications.All];
        await change();
        await _context.Notifications.RemoveForSecretsAsync(
            [.. kept.Select(notification => notification.Secret!.CharacterSecretId)], Token);
        await _context.Notifications.AddAsync(kept, Token);
    }

    private async Task DeleteCharacterAsync() =>
        await new DeleteCharacterCommandHandler(
                _context.Characters, _context.CharacterAccess, _context.CharacterSecrets, _context.Policy, _context.Clock)
            .Handle(new DeleteCharacterCommand(_character.Id), Token);

    private async Task RestoreCharacterAsync() =>
        await new RestoreCharacterCommandHandler(
                _context.Characters, _context.Articles, _context.CharacterAccess, _context.CharacterSecrets,
                _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new RestoreCharacterCommand(_character.Id), Token);

    private async Task AssertHiddenAsync(params UserId[] viewers)
    {
        foreach (var viewer in viewers)
        {
            Assert.Empty(await ListAsync(viewer));
        }
    }

    private async Task AssertChangesNothingAsync(UserId user, CharacterSecretResponse secret)
    {
        var signedIn = _context.SignedIn;
        _context.SignedIn = user;
        var unknown = secret with { Id = Guid.CreateVersion7() };
        Func<CharacterSecretResponse, Task>[] changes =
        [
            target => ChangeAsync(target, "Mine", null),
            ReleaseAsync,
            WithdrawAsync,
            DeleteAsync,
            RestoreAsync,
        ];

        foreach (var change in changes)
        {
            var refused = await Assert.ThrowsAsync<ResourceNotFoundException>(() => change(secret));
            var missing = await Assert.ThrowsAsync<ResourceNotFoundException>(() => change(unknown));
            Assert.Equal(missing.Message, refused.Message);
        }

        _context.SignedIn = signedIn;
    }

    private Task<IReadOnlyList<CharacterSecretResponse>> ListAsync(UserId viewer) => ListAsync(viewer, _character.Id);

    private async Task<IReadOnlyList<CharacterSecretResponse>> ListAsync(UserId viewer, CharacterId character)
    {
        var signedIn = _context.SignedIn;
        _context.SignedIn = viewer;
        try
        {
            return await new ListCharacterSecretsQueryHandler(
                    _context.Characters, _context.CharacterAccess, _context.CharacterSecrets, _context.Policy)
                .Handle(new ListCharacterSecretsQuery(character), Token);
        }
        finally
        {
            _context.SignedIn = signedIn;
        }
    }

    private async Task<CharacterSecretResponse> CreateAsync(string title = Title) =>
        await new CreateCharacterSecretCommandHandler(_context.CharacterSecrets, _context.Policy)
            .Handle(new CreateCharacterSecretCommand(_character.Id, new CharacterSecretContent(title, Text)), Token);

    private async Task<CharacterSecretResponse> ChangeAsync(CharacterSecretResponse secret, string title, string? text) =>
        await new ChangeCharacterSecretCommandHandler(_context.CharacterSecrets, _context.Policy)
            .Handle(
                new ChangeCharacterSecretCommand(CharacterSecretId.From(secret.Id), new CharacterSecretContent(title, text)),
                Token);

    private Task<CharacterSecretResponse> ReleaseAsync(CharacterSecretResponse secret) => SetReleaseAsync(secret, true);

    private Task<CharacterSecretResponse> WithdrawAsync(CharacterSecretResponse secret) => SetReleaseAsync(secret, false);

    private async Task<CharacterSecretResponse> SetReleaseAsync(CharacterSecretResponse secret, bool isReleased) =>
        await new SetCharacterSecretReleaseCommandHandler(_context.CharacterSecrets, _context.Policy)
            .Handle(new SetCharacterSecretReleaseCommand(CharacterSecretId.From(secret.Id), isReleased), Token);

    private async Task<CharacterSecretId> DeleteAsync(CharacterSecretResponse secret) =>
        await new DeleteCharacterSecretCommandHandler(_context.CharacterSecrets, _context.Policy)
            .Handle(new DeleteCharacterSecretCommand(CharacterSecretId.From(secret.Id)), Token);

    private async Task<CharacterSecretResponse> RestoreAsync(CharacterSecretResponse secret) =>
        await new RestoreCharacterSecretCommandHandler(_context.CharacterSecrets, _context.Policy)
            .Handle(new RestoreCharacterSecretCommand(CharacterSecretId.From(secret.Id)), Token);

    private async Task AssignAsync(Campaign campaign) =>
        await new AssignCharacterCommandHandler(
                _context.Campaigns, _context.Characters, _context.CharacterAccess, _context.CharacterSecrets,
                _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new AssignCharacterCommand(_character.Id, campaign.Id), Token);

    private async Task LeaveAsync() =>
        await new RemoveCharacterFromCampaignCommandHandler(
                _context.Characters, _context.CharacterAccess, _context.CharacterSecrets, _context.CharacterResponses,
                _context.Policy, _context.Clock)
            .Handle(new RemoveCharacterFromCampaignCommand(_character.Id), Token);

    private async Task<CharacterId> TransferAsync(ICharacterRepository? characters = null) =>
        CharacterId.From((await new TransferCharacterCommandHandler(
                _context.Campaigns, characters ?? _context.Characters, _context.CharacterLoader(Substitute.For<IRuleEngine>()),
                _context.CharacterAccess, _context.CharacterSecrets, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new TransferCharacterCommand(_character.Id, _elsewhere.Id), Token)).Id);

    private async Task ChangeOwnerAsync(UserId owner)
    {
        var signedIn = _context.SignedIn;
        _context.SignedIn = _gameMaster;
        await new ChangeCharacterOwnerCommandHandler(
                _context.Characters, _context.CharacterAccess, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new ChangeCharacterOwnerCommand(_character.Id, owner), Token);
        _context.SignedIn = signedIn;
    }
}
