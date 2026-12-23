using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.RulePlugins.Commands.InstallRulePlugin;

public sealed class InstallRulePluginCommandHandler(IAuthorizationPolicy policy, RulePluginInstaller installer)
    : ICommandHandler<InstallRulePluginCommand, InstallRulePluginResponse>
{
    public async ValueTask<InstallRulePluginResponse> Handle(
        InstallRulePluginCommand command, CancellationToken cancellationToken)
    {
        policy.EnsurePackagePublisher();

        return await installer.InstallAsync(command, cancellationToken);
    }
}
