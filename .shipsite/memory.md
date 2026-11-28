# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
- 2026-11-28 · Owner declined the write_prd restart for the sample findings and keeps the site as built; a fresh QA check should judge D20 by the proven export-size fact instead of replaying the unwinnable frozen script. — owner's words: "The owner said no to these upstream restarts and keeps the site as it is; none is proposed again for the same findings. — write_prd for: issue:tool.local-remover.no-mask-primary, issue:tool.local-remover.sample-export-keeps-size, issue:tool.local-remover.sample-no-photo-error" — examples, not rules: export-keeps-size; no-mask-primary; sample-no-photo-error — why: tool-specs.json export-keeps-size clicks [data-canvas] nth [10], an index the page can never render, and only the owner can amend the plan file — they said no. The page is proven right: QA's own verdict says the frozen sample is stale, and tester/real-path run (from run_a9eafcdd-938-infra-qa)

## Never do
_(none yet)_

## Product decisions
- 2026-11-28 · Maker chose build: On the homepage tool at 1440x900, the whole tool loop — upload zone, primary action ("Add a photo to start" / "Remove the mark"), the four sample tiles, and in — why: The approved design (design-direction.md:101, PRD QA-24, strategy 首屏即工具, done-criteria D07) already specifies the correct first screen: upload area → one line of format/size small text → primary button, with sample photos beside the tool. T (from run_f0765552-ea7)
- 2026-11-28 · The remover's primary "Remove the mark" button must never dead-end: pressing it with an empty mask runs the Auto auto-detect (hint only if auto finds nothing), and with no photo chosen it stays pressable and answers the  — why: The platform's real-use run presses the primary right after upload without painting a mask; ver_0cda8c4a-d32 showed only "Brush over the mark first…" and both real-use runs waited 278s/274s for a result that never came. (from run_0cda8c4a-d32-infra-qa)

## Open issues
- 2026-11-28 · QA keeps finding [tool.local-remover.sample-export-keeps-size]: qa-agent:/: [launch tool] [done D20] The approved acceptance sample export-keeps-size cannot pass as written on the built site: its canvas click uses nth [1 — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 2×] (from run_a9eafcdd-938-infra-qa)
- 2026-11-28 · Owner's GitHub Actions refuses to start the working copy (owner_actions_unavailable), so run_command/quick_check/verify_live stay refused; D1 databases are not created or migrated yet. wrangler.toml records the DB bindin — why: Every command this run was refused; run_build_check is the only executable gate. A later run must not relearn the D1/migration state or re-add sign-in/checkout controls while the platform rule holds. (from run_31ffa3e4-8f5)
- 2026-11-28 · 首页首屏 render_draft 未完成：连续约 18 次因平台 site_browser_busy:no_free_browser 失败（与本站无关）。草稿本身完整（17,405 字符，保存在 /），已通过 self_check_draft 源码检查，空 edits 即可重发。 — why: 设计契约 check_design 已 passes:true；渲染是 done 的唯一剩余条件，下一回合或后续 run 应先重试 render_draft。 (from run_c1089ba0-a31-design)

## Lessons
- 2026-11-28 · Homepage first screen at 1440x900 must keep the whole tool loop (upload zone, primary action, sample tiles; result state: slider + adjust/download controls) above the 900px fold (owner request orq-r1mlywds1k, done-criter — why: QA run_f0765552-ea7 blocked with route-1:tool-loop-needs-scroll: loop spanned y=463-1120, primary action at ~1075px. The design (design-direction.md 首屏 section) was already right — the build rendered it too tall; fixed by layout compaction, not redesign. (from run_f0765552-ea7)
- 2026-11-28 · Acceptance samples in tool-specs.json must target the DOM the tool spec itself describes: the remover renders exactly one [data-canvas], so every sample's canvas click must use nth [0]. export-keeps-size was frozen with  — why: QA run_0cda8c4a-d32: stamp-removed (nth [0]) passed and export-keeps-size (nth [10]) failed on the same page — the nth index was the sole cause, and no honest build change can make match index 10 exist. (from run_0cda8c4a-d32-infra-qa)
- 2026-11-28 · 设计契约中含英文引号的中文括注（如（"After | Remove 3.0"））会让校验器把首个括注误当证据缺失；写依据时用独立括号且避免引号嵌套。 — why: check_design 曾连续两轮误报首屏对比段落缺（依据：…），去掉内层引号括注后即通过。 (from run_c1089ba0-a31-design)
