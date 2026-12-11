<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Stockbear releases

- Bump the visible app version with `npm version patch --no-git-tag-version` once per app update, unless a larger version bump is requested.
- Run the relevant checks, commit each completed change, and push only to `origin/codex/multi-asset-catalog` with a fast-forward push. Verify GitHub Actions and Vercel Preview.
- Direct pushes to `main`, force pushes, PR merges, production deployments, and remote database migrations require explicit user approval.
