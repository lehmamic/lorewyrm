using DmTool.Application;
using DmTool.Infrastructure;
using DmTool.Server.Authentication;
using DmTool.Server.Bff;
using DmTool.Server.DataProtection;
using DmTool.Server.GraphQL;
using ModelContextProtocol.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

builder.AddServiceDefaults();

builder.AddApiAuthentication();

builder.Services
    .AddMcpServer()
    .WithHttpTransport(options => options.SessionMode = HttpServerSessionMode.Stateless);

builder.AddApiGraphQL();

builder.Services.AddApplication();
builder.AddInfrastructure();
builder.AddPersistentDataProtection();

builder.Services.AddOpenTelemetry()
    .WithMetrics(metrics => metrics.AddMeter(Mediator.Mediator.MeterName))
    .WithTracing(tracing => tracing.AddSource(Mediator.Mediator.ActivitySourceName));

var app = builder.Build();

app.UseDefaultFiles();
app.UseStaticFiles();

app.UseAuthentication();
app.UseAuthorization();

app.UseMiddleware<CsrfHeaderMiddleware>();

app.MapBff();

app.MapGraphQL().RequireAuthorization();

app.MapMcp("/mcp").RequireAuthorization();

app.MapDefaultEndpoints();

app.MapFallbackToFile("index.html");

app.AssertApiEndpointsAreProtected();

app.RunWithGraphQLCommands(args);

public partial class Program;
