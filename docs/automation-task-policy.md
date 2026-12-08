# Scheduled task continuity and repository export

## Standing policy

When the owner requests "add to tasks," "update automations," or "remember and implement":

1. Append or refine the relevant existing scheduled task. Preserve its original purpose, identifier, schedule, and enabled state. Do not create, close, delete, pause, or repurpose tasks to make room. If no existing task fits, report the gap.
2. Export the applicable workflow and task instructions into the authorized project repository. Keep task identifiers, private prompts, personal data and credentials out of Git. Update the existing policy rather than proliferating duplicate files.
3. Use review branches and exact-head verification. Diagnose failing checks from actual evidence; add regression coverage; preserve required gates. Close GitHub issues only when acceptance criteria are verified. Never confuse issue closure with scheduled-task closure.
4. Use a concise 5W1H receipt: what changed, who/which system performed it, when, where (repository/path/SHA/run), why, how verified, blockers and next action. Distinguish authored, applied, observed and verified.
5. Deduplicate by stable non-sensitive source identifiers and destination. Do not use covert tracking or claim persistent memory without evidence. Preserve privacy, consent, access, provider, spending and publication boundaries.

## Studio task mapping

The portable task specification is [automation-tasks.json](automation-tasks.json). Existing scheduled tasks retain ownership of their schedules. The daily content task owns the Studio release-evidence and journal lanes. The paused public availability task remains paused unless explicitly resumed. The manifest is a portable instruction export, not a new scheduler or evidence of deployment.

At execution, inspect the authorized Studio repository's current main and relevant PR/check logs, verify exact-head CI, and work from actual failures. Keep release issue #16 open until its deployment and provider acceptance criteria pass. Ghost is retired; retain historical audit records. Prepare beehiiv draft-only delivery after verified publication entitlement, exact content and destination approval, a provider-specific durable claim, and post-ID readback. Mailchimp is a separate consent-based product email lane. Never retry unknown delivery blindly. Use the existing editorial guard and only public allowlisted evidence in journal drafts. Keep unpublished drafts in chat when a provider or approval gate is missing.

Do not use an exported workflow to activate payments, providers, publishing, or new scheduled tasks implicitly. Record changes to actual scheduling systems separately from repository changes.
