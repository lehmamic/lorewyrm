using DmTool.Application.RuleSystems.Queries.ListRuleSystems;
using Mediator;

namespace DmTool.Server.GraphQL.RuleSystems;

[ExtendObjectType<Query>]
internal static partial class RuleSystemQueries
{
    public static async Task<IReadOnlyList<RuleSystemModel>> GetRuleSystemsAsync(
        [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListRuleSystemsQuery(), cancellationToken)).Select(RuleSystemModel.From)];
}
