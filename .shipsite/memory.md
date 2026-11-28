# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
_(none yet)_

## Open issues
- 2026-11-28 · Owner's GitHub Actions refuses to start the working copy (owner_actions_unavailable), so run_command/quick_check/verify_live stay refused; D1 databases are not created or migrated yet. wrangler.toml records the DB bindin — why: Every command this run was refused; run_build_check is the only executable gate. A later run must not relearn the D1/migration state or re-add sign-in/checkout controls while the platform rule holds. (from run_31ffa3e4-8f5)
- 2026-11-28 · 首页首屏 render_draft 未完成：连续约 18 次因平台 site_browser_busy:no_free_browser 失败（与本站无关）。草稿本身完整（17,405 字符，保存在 /），已通过 self_check_draft 源码检查，空 edits 即可重发。 — why: 设计契约 check_design 已 passes:true；渲染是 done 的唯一剩余条件，下一回合或后续 run 应先重试 render_draft。 (from run_c1089ba0-a31-design)

## Lessons
- 2026-11-28 · 设计契约中含英文引号的中文括注（如（"After | Remove 3.0"））会让校验器把首个括注误当证据缺失；写依据时用独立括号且避免引号嵌套。 — why: check_design 曾连续两轮误报首屏对比段落缺（依据：…），去掉内层引号括注后即通过。 (from run_c1089ba0-a31-design)
