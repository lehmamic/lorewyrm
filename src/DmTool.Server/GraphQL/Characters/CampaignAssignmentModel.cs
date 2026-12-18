using DmTool.Application.Characters;
using NodaTime;

namespace DmTool.Server.GraphQL.Characters;

[GraphQLName("CampaignAssignment")]
public sealed record CampaignAssignmentModel(CharacterCampaignModel Campaign, Instant AssignedAt, Instant? EndedAt)
{
    public static CampaignAssignmentModel From(CampaignAssignmentResponse assignment) =>
        new(CharacterCampaignModel.From(assignment.Campaign), assignment.AssignedAt, assignment.EndedAt);
}
