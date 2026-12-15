using System.Security.Claims;
using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Users.Commands.ProvisionUser;
using DmTool.Domain.Users;
using DmTool.Server.Authentication;
using Mediator;
using Microsoft.AspNetCore.Http;
using NSubstitute;

namespace DmTool.Server.Tests.Authentication;

public sealed class UserProvisioningMiddlewareTests
{
    private readonly IMediator _mediator = Substitute.For<IMediator>();
    private readonly ICurrentUser _currentUser = Substitute.For<ICurrentUser>();

    [Fact]
    public async Task ProvisionsSignedInCallersAndStoresTheirId()
    {
        var id = UserId.New();
        _currentUser.Subject.Returns("sub-1");
        _currentUser.DisplayName.Returns("Ada");
        _currentUser.Email.Returns("ada@example.com");
        _mediator.Send(new ProvisionUserCommand("sub-1", "Ada", "ada@example.com"), Arg.Any<CancellationToken>())
            .Returns(id);
        var context = new DefaultHttpContext
        {
            User = new ClaimsPrincipal(new ClaimsIdentity([new Claim("sub", "sub-1")], "Test")),
        };
        var calledNext = false;

        await new UserProvisioningMiddleware(_ => { calledNext = true; return Task.CompletedTask; })
            .InvokeAsync(context, _currentUser, _mediator);

        Assert.Equal(id, context.Items[HttpContextCurrentUser.UserIdItemKey]);
        Assert.True(calledNext);
    }

    [Fact]
    public async Task LeavesAnonymousCallersAlone()
    {
        var context = new DefaultHttpContext();

        await new UserProvisioningMiddleware(_ => Task.CompletedTask).InvokeAsync(context, _currentUser, _mediator);

        await _mediator.DidNotReceiveWithAnyArgs().Send(Arg.Any<ProvisionUserCommand>(), Arg.Any<CancellationToken>());
        Assert.False(context.Items.ContainsKey(HttpContextCurrentUser.UserIdItemKey));
    }
}
