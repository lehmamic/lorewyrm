using Aspire.Hosting.Kubernetes;
using Aspire.Hosting.Kubernetes.Resources;

namespace DmTool.AppHost;

internal static class KubernetesRollout
{
    public static void KeepOldPodUntilReady(this KubernetesResource service, string healthPath)
    {
        var deployment = (Deployment)service.Workload!;
        deployment.Spec.Strategy.RollingUpdate!.MaxUnavailable = 0;
        deployment.PodTemplate.Spec.Containers.Single().ReadinessProbe = new ProbeV1
        {
            HttpGet = new HttpGetActionV1 { Path = healthPath, Port = "http" },
            PeriodSeconds = 5,
            TimeoutSeconds = 5,
        };
    }
}
