using DmTool.Domain.Articles;
using DmTool.Domain.Encounters;
using Mediator;

namespace DmTool.Application.Encounters.Commands.SetEncounterScene;

public sealed record SetEncounterSceneCommand(EncounterId EncounterId, ArticleId SceneId, bool IsAssigned)
    : ICommand<EncounterResponse>;
