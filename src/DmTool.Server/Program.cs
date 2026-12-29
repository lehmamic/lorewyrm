using DmTool.Application;
using DmTool.Application.Mail;
using DmTool.Infrastructure;
using DmTool.Server.Authentication;
using DmTool.Server.Bff;
using DmTool.Server.DataProtection;
using DmTool.Server.GraphQL;
using DmTool.Server.Images;
using DmTool.Server.Mcp;
using DmTool.Server.Packages;
using DmTool.Server.RulePlugins;
using DmTool.Server.WebApp;
using ModelContextProtocol.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

builder.AddServiceDefaults();

builder.AddApiAuthentication();

builder.Services
    .AddMcpServer(options => options.ServerInstructions = McpInstructions.Text)
    .WithArgumentErrors()
    .WithHttpTransport(options => options.SessionMode = HttpServerSessionMode.Stateless)
    .WithTools<ViewerTools>()
    .WithTools<WorldTools>(McpJson.Options)
    .WithTools<CampaignTools>(McpJson.Options)
    .WithTools<CompendiumTools>(McpJson.Options)
    .WithTools<RuleTools>(McpJson.Options)
    .WithTools<ArticleTools>(McpJson.Options)
    .WithTools<StatblockTools>(McpJson.Options)
    .WithTools<EncounterTools>(McpJson.Options)
    .WithTools<SessionTools>(McpJson.Options)
    .WithTools<SessionLogTools>(McpJson.Options)
    .WithTools<CharacterTools>(McpJson.Options)
    .WithTools<CharacterWorkflowTools>(McpJson.Options)
    .WithTools<CharacterPlayTools>(McpJson.Options)
    .WithTools<MemberTools>(McpJson.Options)
    .WithTools<ContentTools>(McpJson.Options);

builder.AddApiGraphQL();

builder.Services.AddGraphQLCompression();

builder.Services.AddScoped<ClientPluginApi>();

builder.Services.AddSingleton(new PublicAddress(builder.Configuration["App:PublicUrl"]));
builder.Services.AddApplication();
builder.AddInfrastructure();
builder.AddPersistentDataProtection();

builder.Services.AddOpenTelemetry()
    .WithMetrics(metrics => metrics.AddMeter(Mediator.Mediator.MeterName))
    .WithTracing(tracing => tracing.AddSource(Mediator.Mediator.ActivitySourceName));

var app = builder.Build();

app.UseGraphQLCompression();

app.UseDefaultFiles();
app.UseStaticFiles(WebAppFiles.Options);

app.UseAuthentication();
app.UseAuthorization();

app.UseMiddleware<CsrfHeaderMiddleware>();
app.UseMiddleware<UserProvisioningMiddleware>();

app.MapBff();

app.MapGraphQL().RequireAuthorization();

app.MapMcpEndpoints();

app.MapImages();

app.MapPackages();

app.MapPluginHost();

app.MapDefaultEndpoints();

app.MapFallbackToFile("index.html", WebAppFiles.Options);

app.AssertApiEndpointsAreProtected();

app.RunWithGraphQLCommands(args);

public partial class Program;
