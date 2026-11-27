namespace DmTool.Server.GraphQL;

public static class GraphQLServiceCollectionExtensions
{
    public static IHostApplicationBuilder AddApiGraphQL(this IHostApplicationBuilder builder)
    {
        builder.Services
            .AddGraphQLServer()
            .AddQueryType<Query>();

        return builder;
    }
}
