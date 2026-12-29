using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Users;
using DmTool.Application.Users.Commands.UpdateMyPreferences;
using DmTool.Application.Users.Queries.GetMyPreferences;
using DmTool.Domain.Notifications;
using DmTool.Domain.Users;
using DmTool.Testing;
using NodaTime;
using NSubstitute;

namespace DmTool.Application.Tests.Users;

public sealed class MyPreferencesHandlerTests
{
    private static readonly Instant Now = Instant.FromUtc(2026, 12, 15, 10, 0);

    private readonly ICurrentUser _currentUser = Substitute.For<ICurrentUser>();
    private readonly IUserPreferencesRepository _repository = Substitute.For<IUserPreferencesRepository>();
    private readonly UserId _userId = UserId.New();

    public MyPreferencesHandlerTests() => _currentUser.Id.Returns(_userId);

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ReturnsNothingAsLongAsNothingIsStored() =>
        Assert.Equivalent(new UserPreferencesResponse(null, null, null, null, null, []), await QueryAsync(), strict: true);

    [Fact]
    public async Task ReturnsTheStoredPreferencesOfTheCaller()
    {
        Store(UserTheme.Light, "de");

        Assert.Equivalent(new UserPreferencesResponse(UserTheme.Light, "de", null, null, null, []), await QueryAsync(), strict: true);
    }

    [Fact]
    public async Task CreatesThePreferencesOfTheCaller()
    {
        var response = await UpdateAsync(UserTheme.System, "en");

        Assert.Equivalent(new UserPreferencesResponse(UserTheme.System, "en", null, null, null, []), response, strict: true);
        await _repository.Received(1).SaveAsync(
            Arg.Is<UserPreferences>(saved => saved.Id == _userId && saved.Locale == "en" && saved.UpdatedAt == Now),
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ChangesOnlyTheGivenField()
    {
        Store(UserTheme.Light, "de");

        Assert.Equivalent(
            new UserPreferencesResponse(UserTheme.Dark, "de", null, null, null, []),
            await UpdateAsync(UserTheme.Dark, null), strict: true);
    }

    [Fact]
    public async Task DismissesTheStudioHint()
    {
        Store(UserTheme.Light, "de");

        Assert.Equivalent(new UserPreferencesResponse(UserTheme.Light, "de", true, null, null, []), await UpdateAsync(null, null, true), strict: true);
        await _repository.Received(1).SaveAsync(
            Arg.Is<UserPreferences>(saved => saved.StudioHintDismissed == true), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ChangesTheMeasurementSystem()
    {
        Store(UserTheme.Light, "de");

        Assert.Equivalent(
            new UserPreferencesResponse(UserTheme.Light, "de", null, MeasurementSystem.Imperial, null, []),
            await UpdateAsync(null, null, measurementSystem: MeasurementSystem.Imperial), strict: true);
        await _repository.Received(1).SaveAsync(
            Arg.Is<UserPreferences>(saved => saved.MeasurementSystem == MeasurementSystem.Imperial),
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ChangesThePaperFormat()
    {
        Store(UserTheme.Light, "de");

        Assert.Equivalent(
            new UserPreferencesResponse(UserTheme.Light, "de", null, null, PaperFormat.Letter, []),
            await UpdateAsync(null, null, paperFormat: PaperFormat.Letter), strict: true);
        await _repository.Received(1).SaveAsync(
            Arg.Is<UserPreferences>(saved => saved.PaperFormat == PaperFormat.Letter),
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ReplacesTheMutedMailsAndKeepsThemWithoutAList()
    {
        var stored = new UserPreferences(_userId, UserTheme.Light, "de", null, null, null, Now, [NotificationKind.PollOpened]);
        _repository.FindAsync(_userId, Arg.Any<CancellationToken>()).Returns(stored);

        Assert.Equal([NotificationKind.PollOpened], (await UpdateAsync(UserTheme.Dark, null)).MutedMails);
        Assert.Equal(
            [NotificationKind.SessionMoved],
            (await UpdateAsync(null, null, mutedMails: [NotificationKind.SessionMoved])).MutedMails);
        Assert.Empty((await UpdateAsync(null, null, mutedMails: [])).MutedMails);
        await _repository.Received(3).SaveAsync(stored, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task SavesNothingWithoutAChange()
    {
        Store(UserTheme.Light, "de");

        await UpdateAsync(UserTheme.Light, "de");

        await _repository.DidNotReceive().SaveAsync(Arg.Any<UserPreferences>(), Arg.Any<CancellationToken>());
    }

    private void Store(UserTheme theme, string locale) =>
        _repository.FindAsync(_userId, Arg.Any<CancellationToken>())
            .Returns(new UserPreferences(_userId, theme, locale, null, null, null, Now));

    private ValueTask<UserPreferencesResponse> QueryAsync() =>
        new GetMyPreferencesQueryHandler(_currentUser, _repository).Handle(new GetMyPreferencesQuery(), Token);

    private ValueTask<UserPreferencesResponse> UpdateAsync(
        UserTheme? theme, string? locale, bool? studioHintDismissed = null, MeasurementSystem? measurementSystem = null,
        PaperFormat? paperFormat = null, IReadOnlyList<NotificationKind>? mutedMails = null) =>
        new UpdateMyPreferencesCommandHandler(_currentUser, _repository, new MutableClock(Now))
            .Handle(new UpdateMyPreferencesCommand(theme, locale, studioHintDismissed, measurementSystem, paperFormat, mutedMails),
                Token);
}
