using DmTool.Application.Sessions;
using DmTool.Domain.Sessions;

namespace DmTool.Server.GraphQL.Sessions;

[GraphQLName("PrepTask")]
public sealed record PrepTaskModel([property: ID("PrepTask")] PrepTaskId TaskId, string Text, bool IsDone)
{
    public static PrepTaskModel From(PrepTaskResponse task) => new(PrepTaskId.From(task.Id), task.Text, task.IsDone);
}
