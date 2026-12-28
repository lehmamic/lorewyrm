namespace DmTool.Domain.Migrations;

public enum MigrationTrigger
{
    Install,
    CampaignUpgrade,
    CharacterUpgrade,
    Opened,
    ReplacedEntries,
    ChosenReplacement,
}
