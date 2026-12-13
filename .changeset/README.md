# Changesets

Each pull request that changes what users get adds a changeset: run `pnpm changeset`, pick the bump and write one or two sentences for the changelog.

- **patch**: a fix that changes no behaviour anyone relies on.
- **minor**: something new, or a change that keeps old configs and token files working.
- **major**: anything that makes someone change their config, token files, lock file or CSS.

While the version is below 1.0, breaking changes bump the minor number instead.
