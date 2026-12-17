using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Acornima.Ast;
using DmTool.Application.Abstractions.RuleEngine;
using Jint;
using Jint.Runtime;

namespace DmTool.Infrastructure.RuleEngine;

internal sealed class JintRuleEngine(RuleEngineOptions options) : IRuleEngine
{
    private const string DeriveStats = "deriveStats";
    private const string ResolveRoll = "resolveRoll";

    private static readonly Prepared<Script> Lockdown = Engine.PrepareScript(
        """
        Math.random = function () { throw new Error('Math.random is not available in a plugin, use host.dice.'); };
        Object.defineProperty(globalThis, 'Date', { value: undefined, writable: false, configurable: false });
        """,
        "lockdown.js");

    private readonly ConcurrentDictionary<string, Prepared<Script>> hostScripts = new();
    private readonly ConcurrentDictionary<(string Id, string Version, string Api, string SourceHash), Prepared<Script>> pluginScripts = new();

    public Task<JsonElement> DeriveStatsAsync(
        RulePlugin plugin, IRuleEntrySource entries, JsonElement character, CancellationToken cancellationToken) =>
        Task.FromResult(Run(plugin, entries, DeriveStats, character, 0, cancellationToken));

    public Task<JsonElement> ResolveRollAsync(
        RulePlugin plugin, IRuleEntrySource entries, JsonElement request, int seed, CancellationToken cancellationToken) =>
        Task.FromResult(Run(plugin, entries, ResolveRoll, request, seed, cancellationToken));

    private JsonElement Run(
        RulePlugin plugin, IRuleEntrySource entries, string operation, JsonElement input, int seed, CancellationToken cancellationToken)
    {
        if (plugin.ApiMajor is not { } major || !options.ShimsByApiMajor.TryGetValue(major, out var shim))
        {
            throw new RuleEngineException(
                RuleEngineFailure.UnsupportedApi, plugin.Id, operation, $"host API {plugin.ApiVersion} is not supported.");
        }

        var engine = new Engine(engineOptions => engineOptions
            .TimeoutInterval(options.Timeout)
            .MaxStatements(options.MaxStatements)
            .LimitMemory(options.MemoryLimitBytes)
            .LimitRecursion(options.MaxRecursionDepth)
            .CancellationToken(cancellationToken));
        engine.SetValue("__hostGetEntry", new Func<string, string?>(id => entries.Find(id)?.GetRawText()));

        try
        {
            engine.Execute(HostScript(HostScripts.Primitives));
            engine.Execute(HostScript(shim));
            engine.Execute(Lockdown);
            engine.Execute(PluginScript(plugin));
            var result = engine.Invoke("__dispatch", plugin.Id, operation, input.GetRawText(), seed);
            if (!result.IsString())
            {
                throw new RuleEngineException(
                    RuleEngineFailure.ScriptError, plugin.Id, operation, $"operation {operation} returned no result.");
            }

            using var document = JsonDocument.Parse(result.AsString());
            return document.RootElement.Clone();
        }
        catch (ExecutionCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw new OperationCanceledException(cancellationToken);
        }
        catch (Exception exception) when (Classify(exception) is { } failure)
        {
            throw new RuleEngineException(failure.Kind, plugin.Id, operation, failure.Message, exception);
        }
    }

    private (RuleEngineFailure Kind, string Message)? Classify(Exception exception) => exception switch
    {
        TimeoutException => (RuleEngineFailure.Timeout, $"exceeded the time limit of {options.Timeout.TotalMilliseconds} ms."),
        StatementsCountOverflowException =>
            (RuleEngineFailure.Timeout, $"exceeded the limit of {options.MaxStatements} statements."),
        MemoryLimitExceededException =>
            (RuleEngineFailure.MemoryLimit, $"exceeded the memory limit of {options.MemoryLimitBytes / (1024 * 1024)} MB."),
        RecursionDepthOverflowException =>
            (RuleEngineFailure.RecursionLimit, $"exceeded the recursion limit of {options.MaxRecursionDepth} calls."),
        JavaScriptException javaScript when javaScript.Message.StartsWith("UNSUPPORTED_API", StringComparison.Ordinal) =>
            (RuleEngineFailure.UnsupportedApi, javaScript.Message),
        JavaScriptException javaScript => (RuleEngineFailure.ScriptError, javaScript.Message),
        JintException jint => (RuleEngineFailure.ScriptError, jint.Message),
        _ => null,
    };

    private Prepared<Script> HostScript(string name) =>
        hostScripts.GetOrAdd(name, key => Engine.PrepareScript(HostScripts.Read(key), key));

    private Prepared<Script> PluginScript(RulePlugin plugin) =>
        pluginScripts.GetOrAdd((plugin.Id, plugin.Version, plugin.ApiVersion, SourceHash(plugin.Source)), _ =>
        {
            var manifest = JsonSerializer.Serialize(new { id = plugin.Id, version = plugin.Version, api = plugin.ApiVersion });
            var code = $"__register({manifest}, function (definePlugin, host, Math, Date) {{\n{plugin.Source}\n}});";
            return Engine.PrepareScript(code, $"{plugin.Id}@{plugin.Version}");
        });

    private static string SourceHash(string source) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(source)));
}
