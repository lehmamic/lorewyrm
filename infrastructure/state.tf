# Remote state on HCP Terraform, workspace "lorewyrm" with execution mode local: the runner reaches
# Keycloak only through its own tunnel to the Kubernetes API (see README.md).
terraform {
  cloud {
    organization = "lehmamic"

    workspaces {
      name = "lorewyrm"
    }
  }
}
