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

- Keep platform subscription charges separate from workshop customer receivables; platform payment mutations require database-validated super_admin access.
- Enforce subscription access through database policies and current_oficina_id, with PlatformAccessGate as the shared presentation boundary; identity reads remain available for suspended sessions.
- Compute overdue dates in America/Sao_Paulo in both database and UI, so access decisions agree across timezones.
