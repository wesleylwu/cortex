## Agent skills

### Issue tracker

Track issues and specs in GitHub Issues for `wesleylwu/cortex`. See `docs/agents/issue-tracker.md`.

### Pull requests

For every repository change, including documentation and small fixes, follow this workflow unless the user explicitly requests an exception.

1. Use the GitHub issue the user named. Otherwise find the matching issue or create one if none exists.
2. Work on a dedicated branch. Never commit or push directly to `main`. A request to "commit and push" includes opening a pull request.
3. After verification, commit only the task's changes, push the branch and use `gh` to open a pull request against `main`. Follow the `pr` skill. For follow-up changes, update the existing pull request.
4. Include `Closes #<number>` in the PR body for each issue the PR resolves. Use `Refs #<number>` for partial work or related issues that should stay open.
5. Verify the issue references and return links to the PR and issue. Leave merging to the user unless explicitly asked to merge.

### Triage labels

Use the five default triage labels. See `docs/agents/triage-labels.md`.

### Domain docs

This repo uses a single-context layout with `GLOSSARY.md` and `docs/adr/`. See `docs/agents/domain.md`.
