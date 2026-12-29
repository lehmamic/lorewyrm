using DmTool.Application.Abstractions.Images;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain;
using Vogen;
using static ArchUnitNET.Fluent.ArchRuleDefinition;
using static DmTool.ArchitectureTests.SolutionArchitecture;

namespace DmTool.ArchitectureTests;

public sealed class AggregateTests
{
    [Fact]
    public void EveryAggregateHasAVogenId()
    {
        var aggregates = UseCases.OwnTypes(DomainAssembly)
            .Where(type => type is { IsClass: true, IsAbstract: false } && BaseEntity(type) is not null)
            .ToArray();

        var violations = aggregates
            .Where(type => !BaseEntity(type)!.GetGenericArguments()[0].GetCustomAttributes(false)
                .Any(attribute => attribute.GetType().IsGenericType
                                  && attribute.GetType().GetGenericTypeDefinition() == typeof(ValueObjectAttribute<>)))
            .Select(type => type.FullName)
            .ToArray();

        Assert.NotEmpty(aggregates);
        Assert.True(violations.Length == 0, $"These aggregates have an id without [ValueObject]: {string.Join(", ", violations)}");
    }

    [Fact]
    public void PersistencePortsAreImplementedInTheInfrastructure() =>
        Classes().That().ImplementInterface(typeof(IImageStore))
            .Or().ImplementInterface(typeof(IUsedImages))
            .Or().ImplementInterface(typeof(IWorldRepository))
            .Or().ImplementInterface(typeof(ICampaignRepository))
            .Or().ImplementInterface(typeof(IArticleRepository))
            .Or().ImplementInterface(typeof(ICharacterRepository))
            .Or().ImplementInterface(typeof(ICharacterSecretRepository))
            .Or().ImplementInterface(typeof(ISessionRepository))
            .Or().ImplementInterface(typeof(ISessionLogRepository))
            .Or().ImplementInterface(typeof(IEncounterRepository))
            .Or().ImplementInterface(typeof(INotificationRepository))
            .Or().ImplementInterface(typeof(ISessionMailQueue))
            .Or().ImplementInterface(typeof(IStatblockRepository))
            .Or().ImplementInterface(typeof(IRulePluginRepository))
            .Or().ImplementInterface(typeof(IMigrationRunRepository))
            .Or().ImplementInterface(typeof(ICompendiumRepository))
            .Or().ImplementInterface(typeof(ICompendiumEntryStore))
            .Or().ImplementInterface(typeof(IEntryReplacementRepository))
            .Or().ImplementInterface(typeof(IBookContentRepository))
            .Or().ImplementInterface(typeof(IRetiredBookSectionStore))
            .Or().ImplementInterface(typeof(ICleanupJournal))
            .Or().ImplementInterface(typeof(IContentPackRepository))
            .Or().ImplementInterface(typeof(IBookLicenseRepository))
            .Or().ImplementInterface(typeof(IBookUnlockRepository))
            .Or().ImplementInterface(typeof(IUserPreferencesRepository))
            .Should().Be(InfrastructureLayer)
            .Because("use cases reach storage only through ports; MongoDB stays an adapter")
            .Check(Instance);

    private static Type? BaseEntity(Type type)
    {
        for (var current = type.BaseType; current is not null; current = current.BaseType)
        {
            if (current.IsGenericType && current.GetGenericTypeDefinition() == typeof(Entity<>))
            {
                return current;
            }
        }

        return null;
    }
}
