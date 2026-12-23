using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;

namespace DmTool.Application.RulePlugins;

public sealed class GoldenCaseRunner(IRuleEngine engine)
{
    private const string ScriptFile = "system.js";
    private const string GoldenFile = "golden.json";
    private const int MaxValueLength = 300;

    public async Task<GoldenCaseReport> RunAsync(
        RulePluginScript plugin, IRuleEntrySource entries, string? golden, CancellationToken cancellationToken)
    {
        var problems = new List<string>();
        var cases = Read(golden, problems);

        try
        {
            await engine.WarmUpAsync([plugin], cancellationToken);
        }
        catch (RuleEngineException exception)
        {
            problems.Add($"{ScriptFile}: {exception.Reason}");
            return new GoldenCaseReport(cases.Count, problems);
        }

        foreach (var goldenCase in cases)
        {
            if (await FailureOfAsync(plugin, entries, goldenCase, cancellationToken) is { } failure)
            {
                problems.Add($"{GoldenFile}: {goldenCase.Name}: {failure}");
            }
        }

        return new GoldenCaseReport(cases.Count, problems);
    }

    internal static IReadOnlyList<string> SchemaProblems(string? golden)
    {
        var problems = new List<string>();
        Read(golden, problems);
        return problems;
    }

    private static IReadOnlyList<GoldenCase> Read(string? golden, List<string> problems)
    {
        if (golden is null)
        {
            return [];
        }

        try
        {
            using var document = JsonDocument.Parse(golden);
            var root = document.RootElement.Clone();
            var errors = RulePluginSchemas.Errors(RulePluginSchemas.GoldenCases, root);
            problems.AddRange(errors.Select(error => $"{GoldenFile}: {error}"));

            return errors.Count > 0 ? [] : [.. root.EnumerateArray().Select(GoldenCase.Read)];
        }
        catch (JsonException exception)
        {
            problems.Add($"{GoldenFile}: no valid JSON ({exception.Message})");
            return [];
        }
    }

    private async Task<string?> FailureOfAsync(
        RulePluginScript plugin, IRuleEntrySource entries, GoldenCase goldenCase, CancellationToken cancellationToken)
    {
        JsonElement result;
        try
        {
            result = await engine.InvokeAsync(
                plugin, entries, goldenCase.Operation, goldenCase.Input, goldenCase.Seed, goldenCase.Locale, cancellationToken);
        }
        catch (RuleEngineException exception)
        {
            return goldenCase.Error is { } error && exception.Reason.StartsWith(error, StringComparison.Ordinal)
                ? null
                : $"expected {Expectation(goldenCase)}, got the error {Shortened(exception.Reason)}";
        }

        return goldenCase.Expected is { } expected && JsonElement.DeepEquals(expected, result)
            ? null
            : $"expected {Expectation(goldenCase)}, got {Shortened(result.GetRawText())}";
    }

    private static string Expectation(GoldenCase goldenCase) =>
        goldenCase.Expected is { } expected
            ? Shortened(expected.GetRawText())
            : $"the error {Shortened(goldenCase.Error!)}";

    private static string Shortened(string text) => text.Length <= MaxValueLength ? text : $"{text[..MaxValueLength]}…";
}
