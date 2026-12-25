using System.Collections.Concurrent;
using System.Text.Json;
using Acornima.Ast;
using DmTool.Application.Abstractions.RuleEngine;
using Jint;
using Jint.Runtime;

namespace DmTool.Infrastructure.RuleEngine;

internal sealed class JintRuleEngine(RuleEngineOptions options) : IRuleEngine
{
    private const string WarmUp = "warmUp";

    private static readonly Prepared<Script> Lockdown = Engine.PrepareScript(
        """
        Math.random = function () { throw new Error('Math.random is not available in a plugin, use host.dice.'); };
        Object.defineProperty(globalThis, 'Date', { value: undefined, writable: false, configurable: false });
        """,
        "lockdown.js");

    private static readonly (string Prefix, RuleEngineFailure Failure)[] ScriptFailures =
    [
        ("UNSUPPORTED_API", RuleEngineFailure.UnsupportedApi),
        ("UNSUPPORTED_OPERATION", RuleEngineFailure.UnsupportedOperation),
        ("UNKNOWN_PLUGIN", RuleEngineFailure.UnknownPlugin),
        ("MISSING_ENTRY", RuleEngineFailure.MissingEntry),
    ];

    private static readonly IRuleEntrySource NoEntries = new DictionaryRuleEntrySource(new Dictionary<string, JsonElement>());

    private readonly ConcurrentDictionary<string, Prepared<Script>> _hostScripts = new();
    private readonly PreparedScriptCache<PreparedPluginKey, Prepared<Script>> _pluginScripts = new(options.MaxPreparedPlugins);

    private readonly PreparedScriptCache<(PreparedPluginKey Plugin, string Operation), bool> _hooks = new(options.MaxPreparedPlugins * 2);

    internal int PreparedPluginCount => _pluginScripts.Count;

    internal bool IsPrepared(RulePluginScript plugin) => _pluginScripts.Contains(PreparedPluginKey.Of(plugin));

    public Task<JsonElement> InvokeAsync(
        RulePluginScript plugin,
        IRuleEntrySource entries,
        string operation,
        JsonElement input,
        int seed,
        string locale,
        CancellationToken cancellationToken)
    {
        if (!PluginOperation.IsKnown(operation))
        {
            throw new ArgumentOutOfRangeException(nameof(operation), operation, "The operation is not a hook of the plugin contract.");
        }

        return Task.FromResult(Run(plugin, entries, operation, cancellationToken, engine =>
        {
            var result = engine.Invoke("__dispatch", plugin.Id, operation, input.GetRawText(), seed, locale);
            if (!result.IsString())
            {
                throw new RuleEngineException(
                    RuleEngineFailure.ScriptError, plugin, operation, $"operation {operation} returned no result.");
            }

            using var document = JsonDocument.Parse(result.AsString());
            return document.RootElement.Clone();
        }));
    }

    public Task<bool> HasHookAsync(RulePluginScript plugin, string operation, CancellationToken cancellationToken) =>
        Task.FromResult(_hooks.GetOrAdd(
            (PreparedPluginKey.Of(plugin), operation),
            _ => Run(plugin, NoEntries, operation, cancellationToken, engine =>
                engine.Invoke("__hasHook", plugin.Id, operation).AsBoolean())));

    public Task WarmUpAsync(IEnumerable<RulePluginScript> plugins, CancellationToken cancellationToken)
    {
        foreach (var plugin in plugins)
        {
            cancellationToken.ThrowIfCancellationRequested();
            Run(plugin, NoEntries, WarmUp, cancellationToken, _ => 0);
        }

        return Task.CompletedTask;
    }

    private T Run<T>(
        RulePluginScript plugin,
        IRuleEntrySource entries,
        string operation,
        CancellationToken cancellationToken,
        Func<Engine, T> call)
    {
        var shim = Shim(plugin, operation);

        var engine = new Engine(engineOptions => engineOptions
            .TimeoutInterval(options.Timeout)
            .MaxStatements(options.MaxStatements)
            .LimitMemory(options.MemoryLimitBytes)
            .LimitRecursion(options.MaxRecursionDepth)
            .CancellationToken(cancellationToken));
        engine.SetValue("__hostGetEntry", new Func<string, string?>(id => entries.Find(id)?.GetRawText()));

        try
        {
            engine.Execute(HostScript(HostScripts.Primitives, () => HostScripts.Read(HostScripts.Primitives)));
            engine.Execute(shim);
            engine.Execute(Lockdown);
            engine.Execute(PluginScript(plugin));
            return call(engine);
        }
        catch (ExecutionCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw new OperationCanceledException(cancellationToken);
        }
        catch (Exception exception) when (Classify(exception) is { } failure)
        {
            throw new RuleEngineException(failure.Kind, plugin, operation, failure.Message, exception);
        }
    }

    private Prepared<Script> Shim(RulePluginScript plugin, string operation)
    {
        if (plugin.ApiMajor is { } major)
        {
            if (HostScripts.EmbeddedShims.TryGetValue(major, out var embedded))
            {
                return HostScript(embedded, () => HostScripts.Read(embedded));
            }

            if (options.AdditionalShims.TryGetValue(major, out var source))
            {
                return HostScript($"shim-v{major}.extra.js", () => source);
            }
        }

        throw new RuleEngineException(
            RuleEngineFailure.UnsupportedApi, plugin, operation, $"host API {plugin.ApiVersion} is not supported.");
    }

    private (RuleEngineFailure Kind, string Message)? Classify(Exception exception) => exception switch
    {
        RuleEngineException => null,
        TimeoutException => (RuleEngineFailure.Timeout, $"exceeded the time limit of {options.Timeout.TotalMilliseconds} ms."),
        StatementsCountOverflowException =>
            (RuleEngineFailure.Timeout, $"exceeded the limit of {options.MaxStatements} statements."),
        MemoryLimitExceededException =>
            (RuleEngineFailure.MemoryLimit, $"exceeded the memory limit of {options.MemoryLimitBytes / (1024 * 1024)} MB."),
        RecursionDepthOverflowException =>
            (RuleEngineFailure.RecursionLimit, $"exceeded the recursion limit of {options.MaxRecursionDepth} calls."),
        JavaScriptException javaScript => (ScriptFailure(javaScript.Message), javaScript.Message),
        JintException jint => (RuleEngineFailure.ScriptError, jint.Message),
        JsonException => (RuleEngineFailure.ScriptError, "returned a result that is not valid JSON or is nested too deeply."),
        _ => null,
    };

    private static RuleEngineFailure ScriptFailure(string message) =>
        ScriptFailures.FirstOrDefault(entry => message.StartsWith(entry.Prefix + ":", StringComparison.Ordinal)) is
        { Prefix: not null } match
            ? match.Failure
            : RuleEngineFailure.ScriptError;

    private Prepared<Script> HostScript(string name, Func<string> source) =>
        _hostScripts.GetOrAdd(name, key => Engine.PrepareScript(source(), key));

    private Prepared<Script> PluginScript(RulePluginScript plugin) =>
        _pluginScripts.GetOrAdd(PreparedPluginKey.Of(plugin), _ =>
        {
            var manifest = JsonSerializer.Serialize(new { id = plugin.Id, version = plugin.Version, api = plugin.ApiVersion });
            var code = $"__register({manifest}, function (definePlugin, host, Math, Date) {{\n{plugin.Source}\n}});";
            return Engine.PrepareScript(code, $"{plugin.Id}@{plugin.Version}");
        });
}
