using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Users.Queries.GetViewer;
using DmTool.Domain.Users;
using DmTool.Testing;
using NSubstitute;

namespace DmTool.Application.Tests.Users;

public sealed class GetViewerQueryHandlerTests
{
    private readonly ICurrentUser _currentUser = Substitute.For<ICurrentUser>();
    private readonly IUserRepository _users = Substitute.For<IUserRepository>();

    [Fact]
    public async Task ReturnsTheSignedInUser()
    {
        var user = new UserFaker().Generate();
        _currentUser.Id.Returns(user.Id);
        _users.FindByIdAsync(user.Id, Arg.Any<CancellationToken>()).Returns(user);

        var response = await new GetViewerQueryHandler(_currentUser, _users, new AuthorizationPolicy(_currentUser))
            .Handle(new GetViewerQuery(), TestContext.Current.CancellationToken);

        Assert.Equal(user.Id.Value, response.Id);
        Assert.Equal(user.DisplayName, response.DisplayName);
        Assert.Equal(user.Email, response.Email);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task TellsWhetherTheViewerIsAnAdministrator(bool isAdministrator)
    {
        var user = new UserFaker().Generate();
        _currentUser.IsAuthenticated.Returns(true);
        _currentUser.IsAdministrator.Returns(isAdministrator);
        _currentUser.Id.Returns(user.Id);
        _users.FindByIdAsync(user.Id, Arg.Any<CancellationToken>()).Returns(user);

        var response = await new GetViewerQueryHandler(_currentUser, _users, new AuthorizationPolicy(_currentUser))
            .Handle(new GetViewerQuery(), TestContext.Current.CancellationToken);

        Assert.Equal(isAdministrator, response.IsAdministrator);
    }

    [Fact]
    public async Task FailsWhenTheUserWasNotProvisioned()
    {
        _currentUser.Id.Returns(UserId.New());

        await Assert.ThrowsAsync<InvalidOperationException>(async () =>
            await new GetViewerQueryHandler(_currentUser, _users, new AuthorizationPolicy(_currentUser))
                .Handle(new GetViewerQuery(), TestContext.Current.CancellationToken));
    }
}
