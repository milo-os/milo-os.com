# Release

www.milo-os.com runs on Datum Compute, as the `milo-os-com` workload in the
`datum-cloud` project.

## Publish a release

Publish a GitHub release with a tag like `v1.2.13`. The Deploy workflow
(`.github/workflows/deploy.yml`) then:

1. Builds the image from the tag and pushes
   `ghcr.io/milo-os/milo-os-com:<tag>-compute` (for example `v1.2.13-compute`).
   The suffix keeps it apart from the plain `<tag>` images that earlier
   workflows pushed to the same package. The workflow labels the image with the
   release version itself, so this works for releases from before the workflow
   too. An image tag is pushed once. If it already exists and is not this
   workflow's build of the same commit, the run fails rather than overwriting
   it.
2. Rolls the workload to that image, pinned by digest. The workload runs two
   instances and Compute replaces them one at a time, so the site keeps
   answering during the switch.
3. Confirms the rollout, and fails if any check does not pass within 10 minutes:
   - every instance of the workload runs the new digest and is Ready, with at
     least two of them;
   - `https://www.milo-os.com/` answers 200;
   - if the release serves `/version` (releases that include this workflow), it
     returns the tag.

Only the latest release deploys automatically. A pre-release, or an older
version published late, is skipped with a warning. A release that is newer than
the latest release but is not the latest fails the run, so a person checks it.

## Redeploy or roll back

Run the Deploy workflow from the Actions tab with the release tag to deploy. Any
published release can be deployed this way, including releases from before this
workflow such as v1.2.12. Those have no `/version` page, so the run confirms
them by the image the instances run and by the site answering 200.

## Check the live version

```shell
curl https://www.milo-os.com/version
```

Every response also carries the version in the `X-Site-Version` header. Both
exist from the first release that includes this workflow.

## Setup

The workflow uses the `datum-compute` environment, which holds the
`DATUM_SA_CREDENTIALS` secret: the JSON key of a Datum service account in
`datum-cloud` that can:

- update the `milo-os-com` workload;
- read the `milo-os-com-secrets` Secret;
- get and list instances (`compute.datumapis.com/instances`), which the
  rollout check reads. Without this, the check fails at once with a permission
  error.

The GHCR package `milo-os-com` must be public, because the workload pulls it
anonymously.

## Retired Kubernetes setup

`config/` is the retired Kubernetes setup. It is no longer published or
deployed, still points at `:latest`, and will be removed.
