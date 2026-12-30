using Aspire.Hosting.Kubernetes;
using Aspire.Hosting.Kubernetes.Resources;

namespace DmTool.AppHost;

internal static class KubernetesRollout
{
    // The same 15 minutes as in deploy.yml
    private const int StartDeadlineSeconds = 900;

    public static void KeepOldPodUntilReady(this KubernetesResource service, string healthPath)
    {
        var deployment = (Deployment)service.Workload!;
        deployment.Spec.Strategy.RollingUpdate!.MaxUnavailable = 0;
        deployment.Spec.ProgressDeadlineSeconds = StartDeadlineSeconds;
        deployment.PodTemplate.Spec.Containers.Single().ReadinessProbe = new ProbeV1
        {
            HttpGet = new HttpGetActionV1 { Path = healthPath, Port = "http" },
            PeriodSeconds = 5,
            TimeoutSeconds = 5,
        };
    }
}
