using System.Text.Json;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Characters;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain;
using DmTool.Domain.RuleSystems;
using DmTool.Server.GraphQL.Errors;
using HotChocolate;
using HotChocolate.Execution;
using HotChocolate.Types;
using Microsoft.Extensions.DependencyInjection;

namespace DmTool.Server.Tests.GraphQL;

public sealed class ValidationErrorTests
{
    private static readonly Dictionary<string, Action> Failures = new()
    {
        [nameof(DomainException)] = () => RuleSystemCatalog.Get(RuleSystemId.From("chess")),
        [nameof(InvalidInputException)] = () => throw new InvalidInputException("The image is empty."),
        [nameof(ReferenceNotFoundException)] = () => throw new ReferenceNotFoundException("The parent was not found."),
        [nameof(ConflictException)] = () => throw new ConflictException("The source key is taken."),
        [nameof(RulePluginMissingException)] = () => throw new RulePluginMissingException(RuleSystemCatalog.DnD2024, 1),
        [nameof(CharacterIncompleteException)] = () => throw new CharacterIncompleteException(["Choose a class."]),
        [nameof(CharacterOptionLockedException)] = () => throw new CharacterOptionLockedException(["Cartographer"]),
        [nameof(ConcurrentChangeException)] = () => throw new ConcurrentChangeException(),
    };

    private static readonly Type[] TranslatedTypes =
    [
        typeof(DomainException),
        .. typeof(UseCaseException).Assembly.GetTypes()
            .Where(type => type.IsSubclassOf(typeof(UseCaseException)) && !type.IsAbstract),
    ];

    public static TheoryData<string> TranslatedTypeNames => [.. TranslatedTypes.Select(type => type.Name)];

    [Fact]
    public void HasAConstructorForEveryTranslatedException()
    {
        var accepted = typeof(ValidationError).GetConstructors()
            .Select(constructor => Assert.Single(constructor.GetParameters()).ParameterType)
            .ToHashSet();

        Assert.DoesNotContain(TranslatedTypes, type => !accepted.Contains(type));
    }

    [Theory]
    [MemberData(nameof(TranslatedTypeNames))]
    public async Task ReachesTheMutationPayload(string exception)
    {
        var expected = Record.Exception(Failures[exception])!;
        var executor = await new ServiceCollection()
            .AddGraphQLServer()
            .AddQueryType<EmptyQuery>()
            .AddMutationType<FailingMutation>()
            .AddMutationConventions(applyToAllMutations: true)
            .AddErrorFilter<ClientErrorFilter>()
            .BuildRequestExecutorAsync(cancellationToken: TestContext.Current.CancellationToken);

        var result = await executor.ExecuteAsync(
            $$"""mutation { fail(input: { exception: "{{exception}}" }) { errors { ... on ValidationError { message } } } }""",
            TestContext.Current.CancellationToken);
        var response = JsonDocument.Parse(result.ToJson()).RootElement;

        Assert.Equal(exception, expected.GetType().Name);
        Assert.False(response.TryGetProperty("errors", out _), response.GetRawText());
        var error = Assert.Single(response.GetProperty("data").GetProperty("fail").GetProperty("errors").EnumerateArray());
        Assert.Equal(expected.Message, error.GetProperty("message").GetString());
    }

    public sealed class EmptyQuery
    {
        public string Name => "empty";
    }

    public sealed class FailingMutation
    {
        [Error<ValidationError>]
        public string Fail(string exception)
        {
            Failures[exception]();
            return exception;
        }
    }
}
