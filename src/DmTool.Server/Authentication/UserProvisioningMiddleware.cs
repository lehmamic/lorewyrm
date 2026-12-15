using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Users.Commands.ProvisionUser;
using Mediator;

namespace DmTool.Server.Authentication;

internal sealed class UserProvisioningMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context, ICurrentUser currentUser, IMediator mediator)
    {
        if (context.User.Identity?.IsAuthenticated == true)
        {
            var userId = await mediator.Send(
                new ProvisionUserCommand(currentUser.Subject, currentUser.DisplayName, currentUser.Email),
                context.RequestAborted);

            context.Items[HttpContextCurrentUser.UserIdItemKey] = userId;
        }

        await next(context);
    }
}
