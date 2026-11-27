using DmTool.Application;
using DmTool.Infrastructure;
using DmTool.Server.GraphQL;
using ModelContextProtocol.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

builder.AddServiceDefaults();

builder.Services
    .AddMcpServer()
    .WithHttpTransport(options => options.SessionMode = HttpServerSessionMode.Stateless);

builder.AddApiGraphQL();

builder.Services.AddApplication();
builder.AddInfrastructure();

builder.Services.AddOpenTelemetry()
    .WithMetrics(metrics => metrics.AddMeter(Mediator.Mediator.MeterName))
    .WithTracing(tracing => tracing.AddSource(Mediator.Mediator.ActivitySourceName));

var app = builder.Build();

app.MapGraphQL();

app.MapMcp("/mcp");

app.MapDefaultEndpoints();

app.RunWithGraphQLCommands(args);

public partial class Program;
