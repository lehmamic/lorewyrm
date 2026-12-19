using System.IO.Compression;
using Microsoft.AspNetCore.ResponseCompression;

namespace DmTool.Server.GraphQL;

internal static class GraphQLCompressionExtensions
{
    public static IServiceCollection AddGraphQLCompression(this IServiceCollection services) =>
        services
            .AddResponseCompression(options =>
            {
                // Why: /graphql answers cookies only with the X-CSRF header, so no other site can measure the size of an answer.
                options.EnableForHttps = true;
                options.MimeTypes = [.. ResponseCompressionDefaults.MimeTypes, "application/graphql-response+json"];
            })
            .Configure<BrotliCompressionProviderOptions>(options => options.Level = CompressionLevel.Fastest)
            .Configure<GzipCompressionProviderOptions>(options => options.Level = CompressionLevel.Fastest);

    public static IApplicationBuilder UseGraphQLCompression(this IApplicationBuilder app) =>
        app.UseWhen(
            context => context.Request.Path.StartsWithSegments("/graphql"),
            branch => branch.UseResponseCompression());
}
