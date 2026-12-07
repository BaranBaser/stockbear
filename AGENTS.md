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
- For each completed Stockbear change, run the relevant checks, commit the change, and push it to `main` on `BaranBaser/stockbear` unless the user requests a different release scope.
- Wait for GitHub checks and the Vercel production deployment, then verify the affected feature at https://stockbear-theta.vercel.app/ before reporting it live.
