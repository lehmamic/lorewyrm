using System.ComponentModel;
using DmTool.Application.Users;
using DmTool.Application.Users.Queries.GetViewer;
using Mediator;
using ModelContextProtocol.Server;

namespace DmTool.Server.Mcp;

[McpServerToolType]
public sealed class ViewerTools(IMediator mediator)
{
    [McpServerTool(Name = "get_viewer", ReadOnly = true)]
    [Description("Returns the signed-in user: id, display name, email and whether they are an administrator.")]
    public async Task<UserResponse> GetViewer(CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(new GetViewerQuery(), cancellationToken));
}
