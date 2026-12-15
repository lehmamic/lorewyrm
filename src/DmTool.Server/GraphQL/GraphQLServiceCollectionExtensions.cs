using DmTool.Server.GraphQL.Errors;
using DmTool.Server.GraphQL.Users;
using HotChocolate.Execution.Configuration;
using NodaTime;
using NodaTimeTypes = HotChocolate.Types.NodaTime;

namespace DmTool.Server.GraphQL;

public static class GraphQLServiceCollectionExtensions
{
    public static IHostApplicationBuilder AddApiGraphQL(this IHostApplicationBuilder builder)
    {
        builder.Services
            .AddGraphQLServer()
            .AddQueryType<Query>()
            .AddTypeExtension<UserQueries>()
            .AddErrorFilter<AuthorizationErrorFilter>()
            .AddNodaTimeScalars();

        return builder;
    }

    internal static IRequestExecutorBuilder AddNodaTimeScalars(this IRequestExecutorBuilder builder) =>
        builder
            .AddType<NodaTimeTypes.DateTimeType>()
            .BindRuntimeType<Instant, NodaTimeTypes.DateTimeType>()
            .AddTypeConverter<Instant, OffsetDateTime>(instant => instant.WithOffset(Offset.Zero))
            .AddTypeConverter<OffsetDateTime, Instant>(value => value.ToInstant())
            .AddType<NodaTimeTypes.LocalDateType>()
            .AddType<NodaTimeTypes.LocalTimeType>()
            .AddType<NodaTimeTypes.LocalDateTimeType>()
            .AddType<NodaTimeTypes.DurationType>();
}
