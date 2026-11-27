var builder = DistributedApplication.CreateBuilder(args);

var mongo = builder
    .AddMongoDB("mongo")
    .WithDataVolume()
    .WithLifetime(ContainerLifetime.Persistent);

var database = mongo.AddDatabase("dmtool");

var server = builder
    .AddProject<Projects.DmTool_Server>("server")
    .WithReference(database)
    .WaitFor(database)
    .WithHttpHealthCheck("/health")
    .WithExternalHttpEndpoints();

builder
    .AddViteApp("web", "../web")
    .WithReference(server)
    .WaitFor(server);

builder.Build().Run();
