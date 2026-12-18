# Release

www.milo-os.com runs on Datum Compute, as the `milo-os-com` workload in the
`datum-cloud` project.

## Publish a release

Publish a GitHub release with a tag like `v1.2.13`. The Deploy workflow
(`.github/workflows/deploy.yml`) then:

1. Builds the image from the tag and pushes `ghcr.io/milo-os/milo-os-com:<tag>-compute`
   (for example `v1.2.13-compute`). The suffix keeps it apart from the plain
   `<tag>` images that earlier workflows pushed to the same package. An image
   tag is pushed once. If it already exists and is not this workflow's build of
   the same commit, the run fails rather than overwriting it. The site still
   reports the plain release tag.
2. Rolls the workload to that image, pinned by digest. The workload runs two
   instances and Compute replaces them one at a time, so the site keeps
   answering during the switch.
3. Waits until `https://www.milo-os.com/version` returns the tag, and fails if it
   does not within 10 minutes.

Only the latest release deploys automatically. A pre-release, or an older
version published late, is skipped with a warning. A release that is newer than
the latest release but is not the latest fails the run, so a person checks it.

## Redeploy or roll back

Run the Deploy workflow from the Actions tab with the release tag to deploy. Any
published release can be deployed this way.

## Check the live version

```shell
curl https://www.milo-os.com/version
```

Every response also carries the version in the `X-Site-Version` header.

## Setup

The workflow uses the `datum-compute` environment, which holds the
`DATUM_SA_CREDENTIALS` secret: the JSON key of a Datum service account that can
update the `milo-os-com` workload and read the `milo-os-com-secrets` Secret in
`datum-cloud`. The GHCR package `milo-os-com` must be public, because the
workload pulls it anonymously.

## Retired Kubernetes setup

`config/` is the retired Kubernetes setup. It is no longer published or
deployed, still points at `:latest`, and will be removed.
