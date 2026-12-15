using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Users.Commands.ProvisionUser;
using DmTool.Domain.Users;
using DmTool.Testing;
using NodaTime;
using NSubstitute;

namespace DmTool.Application.Tests.Users;

public sealed class ProvisionUserCommandHandlerTests
{
    private static readonly Instant Now = Instant.FromUtc(2026, 12, 15, 10, 0);

    private readonly IUserRepository _users = Substitute.For<IUserRepository>();
    private readonly MutableClock _clock = new(Now);

    private ProvisionUserCommandHandler Handler => new(_users, _clock);

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task CreatesTheUserOnTheFirstLogin()
    {
        var id = await Handler.Handle(new ProvisionUserCommand("sub-1", "Ada", "ada@example.com"), Token);

        await _users.Received(1).AddAsync(
            Arg.Is<User>(user => user.Id == id && user.Subject == "sub-1" && user.CreatedAt == Now),
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ReusesTheExistingUser()
    {
        var existing = User.Provision("sub-1", "Ada", "ada@example.com", Now);
        _users.FindBySubjectAsync("sub-1", Arg.Any<CancellationToken>()).Returns(existing);

        var id = await Handler.Handle(new ProvisionUserCommand("sub-1", "Ada", "ada@example.com"), Token);

        Assert.Equal(existing.Id, id);
        await _users.DidNotReceive().AddAsync(Arg.Any<User>(), Arg.Any<CancellationToken>());
        await _users.DidNotReceive().UpdateAsync(Arg.Any<User>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task KeepsTheStoredUserWhenNameAndEmailClaimsAreMissing()
    {
        var existing = User.Provision("sub-1", "Ada", "ada@example.com", Now);
        _users.FindBySubjectAsync("sub-1", Arg.Any<CancellationToken>()).Returns(existing);

        await Handler.Handle(new ProvisionUserCommand("sub-1", null, null), Token);

        await _users.DidNotReceive().UpdateAsync(Arg.Any<User>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task SyncsChangedNameAndEmail()
    {
        var existing = User.Provision("sub-1", "Ada", "ada@example.com", Now);
        _users.FindBySubjectAsync("sub-1", Arg.Any<CancellationToken>()).Returns(existing);
        _clock.Advance(Duration.FromDays(1));

        await Handler.Handle(new ProvisionUserCommand("sub-1", "Ada King", "ada@example.com"), Token);

        await _users.Received(1).UpdateAsync(
            Arg.Is<User>(user => user.DisplayName == "Ada King" && user.UpdatedAt == _clock.Now),
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ReturnsTheUserOfAConcurrentFirstLogin()
    {
        var winner = User.Provision("sub-1", "Ada", "ada@example.com", Now);
        _users.FindBySubjectAsync("sub-1", Arg.Any<CancellationToken>()).Returns(null, winner);
        _users.AddAsync(Arg.Any<User>(), Arg.Any<CancellationToken>())
            .Returns(_ => throw new DuplicateUserException("sub-1", new InvalidOperationException()));

        var id = await Handler.Handle(new ProvisionUserCommand("sub-1", "Ada", "ada@example.com"), Token);

        Assert.Equal(winner.Id, id);
    }
}
