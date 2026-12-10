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

- For each completed Stockbear change, run the relevant checks, commit the change, and push it to `main` on `BaranBaser/stockbear` unless the user requests a different release scope.
- Wait for GitHub checks and the Vercel production deployment, then verify the affected feature at https://stockbear-theta.vercel.app/ before reporting it live.

## Mandatory execution restrictions

- Terminal-only development using native shell and file tools.
- NEVER launch Cursor, VS Code, Antigravity, Cline or external coding agents.
- NEVER use Computer Use, CUA, desktop automation or GUI application launch tools.
- Do not delegate implementation to external AI systems.
- Use headless Playwright for UI tests and screenshots.
- If native terminal access fails, report BLOCKED. Do not switch to another application.
- Do not modify system settings or permissions to bypass restrictions.
- Preserve existing code, uncommitted changes and checkpoint commits.
- Never terminate unrelated user processes.
