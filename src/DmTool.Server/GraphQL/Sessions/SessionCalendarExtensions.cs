using DmTool.Application.Sessions.Queries.GetSessionCalendar;
using Mediator;

namespace DmTool.Server.GraphQL.Sessions;

[ExtendObjectType<SessionModel>]
internal static partial class SessionCalendarExtensions
{
    [GraphQLDescription("The date as an iCalendar file (RFC 5545). Null without a date.")]
    public static async Task<string?> GetCalendarFileAsync(
        [Parent] SessionModel session, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        await mediator.Send(new GetSessionCalendarQuery(session.Id), cancellationToken);
}
