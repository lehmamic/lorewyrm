namespace DmTool.Server.GraphQL;

public sealed class Query
{
    public string ApiVersion() => typeof(Query).Assembly.GetName().Version?.ToString() ?? "0.0.0";
}
