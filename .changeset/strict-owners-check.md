---
'outstatic': patch
---

GitHub login now requires a configured repository owner and only admits collaborators on that repository. Without an owner, login shows a "repository not configured" error instead of letting any GitHub user in.

**Upgrading:** sites that already set `OST_REPO_OWNER` and `OST_REPO_SLUG`, and Outstatic Pro sites using `OUTSTATIC_API_KEY`, don't need to change anything. If you use your own GitHub OAuth app without `OST_REPO_OWNER`:

- **Not on Vercel:** set `OST_REPO_OWNER` to the user or organization that owns your content repository, then restart or redeploy. Nobody can log in until it is set.
- **On Vercel:** the owner defaults to `VERCEL_GIT_REPO_OWNER`, which requires a connected Git repository and exposed system environment variables. Set `OST_REPO_OWNER` yourself if your content repository has a different owner from the deployed one.
- **Editors:** everyone who logs in with GitHub needs write access to the content repository.
- **Existing sessions:** access is checked at login, so sessions created before the upgrade can last up to 30 days. To sign everyone out, set `OST_TOKEN_SECRET` to a new random value of at least 32 characters and redeploy.
