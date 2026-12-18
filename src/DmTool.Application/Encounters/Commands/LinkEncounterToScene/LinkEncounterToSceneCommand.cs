using DmTool.Domain.Articles;
using DmTool.Domain.Encounters;
using Mediator;

namespace DmTool.Application.Encounters.Commands.LinkEncounterToScene;

public sealed record LinkEncounterToSceneCommand(EncounterId EncounterId, ArticleId? SceneId) : ICommand<EncounterResponse>;
