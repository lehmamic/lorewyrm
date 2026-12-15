namespace DmTool.Domain.Authorization;

public readonly record struct GameMasterSecret<T>(T Value)
    where T : class
{
    public T? RevealTo(CampaignRole? role) => role == CampaignRole.GameMaster ? Value : null;

    public override string ToString() => nameof(GameMasterSecret<T>);
}
