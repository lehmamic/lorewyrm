# The database of the server runs in the cluster and is set up there
data "terraform_remote_state" "platform" {
  backend = "remote"

  config = {
    organization = "lehmamic"
    workspaces   = { name = "platform" }
  }
}
