/**
 * advisor/convergence.mjs — shared convergence-round message building (round 2+).
 * buildConvergenceBody / buildConvergenceInstructions: SINGLE source for the
 * round-2+ sections of CODE reviews, used by BOTH the normal flow
 * (buildAdvisorFollowUp) and the legacy path (buildAdvisorUserMessage) — fixes must
 * not be replicated in two places. buildPriorReviewBlock serves the design-review
 * round 2+, whose prior output is a reference rather than a verification list.
 * Lives in its own module to avoid the advisor-entry
 * ↔ message-building import cycle.
 */

/**
 * Shared convergence-round instructions — single source for BOTH paths
 * (buildAdvisorUserMessage's legacy convergence block and
 * buildAdvisorFollowUp), so the wording cannot diverge.
 * Round 2 may flag obvious new issues; round 3+ is strict verification.
 * @param {number} round — convergence round number (2+)
 * @param {string[]|null} scopeFiles — optional file list for the no-response fallback
 * @returns {string[]} the numbered instruction lines (callers spread them)
 */
export function buildConvergenceInstructions(round, scopeFiles = null) {
  const fileList = scopeFiles?.length
    ? ` The review surface is: ${scopeFiles.slice(0, 10).join(", ")}.`
    : ""
  return [
    `1. IMPORTANT: verify EVERY item of the prior review output against the CURRENT FILE STATE with \`read\` — never decide based on earlier snapshots alone.${fileList}`,
    "2. STALE-CONTEXT WARNING: any diff or file content from earlier messages is a historical snapshot — treat it as expired. Only fresh `read` results describe the current state.",
    "3. You have no git tool; git output in earlier messages is historical and untrustworthy (committed fixes never show in a diff).",
    "4. `read` the files named in the prior review output (or the review surface above) in full — ALWAYS. Batch reads/greps in a single reply.",
    "5. Evidence rule: every 'Unfixed'/'New' finding MUST quote the exact line content from THIS round's `read` output — one CONTIGUOUS excerpt, quoted exactly as it stands. Line numbers alone are NOT evidence — they may be stale or fabricated. Findings without a fresh quoted line are treated as unverified and will not be accepted.",
    "6. Produce your verification table. Do not re-read content you already have.",
    round === 2
      ? "7. You may flag obvious NEW issues introduced by the fixes (crashes, data loss, logic errors — not style)."
      : "7. Do NOT look for new issues.",
  ]
}

/**
 * Shared convergence body — SINGLE source for the round-2+ message sections
 * (decision 2026-08-08): the FULL verbatim prior review output is the only
 * complete verification list; the agent response table is a focus aid only.
 * Used by buildAdvisorFollowUp (the normal flow) and the legacy path in
 * messages.mjs (direct external callers of buildAdvisorUserMessage) — fixes
 * must not be replicated in two places.
 * @param {string} p — full prior review output (verbatim)
 * @param {string} response — agent fix-claims table (or fallback text)
 * @param {number} round — next round number (>= 2)
 * @param {string[]|null} [scopeFiles] — review surface for instructions
 * @returns {string} the convergence message
 */
export function buildConvergenceBody(p, response, round, scopeFiles) {
  // Explicit guards (2026-12-14): same throw-on-missing discipline as
  // messages.mjs (buildDesignApprovalBlock / requireBatchBrief) — a null prior
  // or a round below 2 would otherwise render as "null" / "Round null" in the
  // message body with no failure. Misuse fails loudly at the builder.
  if (typeof p !== "string" || !p) {
    throw new TypeError("buildConvergenceBody: p must be the full prior review output (non-empty string) — the prior output is the only complete verification list and is never defaulted")
  }
  if (!Number.isInteger(round) || round < 2) {
    throw new TypeError("buildConvergenceBody: round must be an integer >= 2 — round 1 is the full review, not a verification round (a caller at round 1 must build a fresh-review message instead)")
  }
  const label = round === 2 ? "Verify Prior Table + Flag New Issues" : "Strict Verification"
  const reminder = round === 2
    ? "verify every item in the prior review output and flag only obvious new issues introduced by the fixes"
    : "strictly verify only the prior review output — do NOT look for new issues"
  const parts = [
    `## Round ${round} — ${label}`,
    "",
    // Plain "System reminder:" form, no brackets (2026-12-14): advisor.mjs's
    // transport convention keeps review messages bracket-free — some
    // OpenAI-compatible servers parse '['-prefixed content as structured data
    // (see prepareAdvisorMessages). This line sits mid-message today, but the
    // convention is about the whole message staying a plain string.
    `System reminder: this is round ${round} of the convergence protocol. ` +
      `The system prompt for this round has already narrowed the review scope — follow it: ${reminder}.`,
    "",
    // Prior review output IS in the context (decision 2026-08-08): the FULL
    // verbatim output of the last review — the only complete verification list.
    // The agent response table covers only issues the agent chose to answer,
    // so issues the agent skipped would silently escape convergence without
    // the prior output. The model understands the review output directly —
    // no table/header/phrase parsing. Restatement risk is handled
    // mechanically: host-verified citations reject references that do not
    // match the CURRENT disk state, and fresh sessions exclude old read data.
    // The agent response table stays as a focus aid ("I fixed X"), not as the
    // to-verify list.
    "## Prior Review Output (verify every item it raises)",
    p,
    "",
    "## Agent Response (fix claims — reference only)",
    response,
    "",
    "## Instructions",
    ...buildConvergenceInstructions(round, scopeFiles),
    "",
  ]
  return parts.join("\n")
}

/**
 * Design-review reference block for round 2+ (decision 2026-11-16 — a design
 * review has NO convergence decay). The prior review output and the agent's fix
 * claims travel so the reviewer does not re-report what is already fixed, but
 * both are REFERENCE: the round is a full review at the same standard as the
 * first, and the prior items are not the verification list.
 * Deliberately separate from buildConvergenceBody — that one keeps serving code
 * reviews, whose rounds DO narrow (round 2 semi-convergence, round 3+ strict).
 * @param {string} p — full prior review output (verbatim)
 * @param {string} response — agent fix-claims table (or fallback text)
 * @returns {string} the reference block
 */
export function buildPriorReviewBlock(p, response) {
  // Same guard family as buildConvergenceBody (2026-12-14 review, same-batch
  // fix): the design branch's `p` comes from the same derivation
  // (prior ?? _lastAdvisorOutput) and a non-string would silently render as
  // "[object Object]" in the reference block — fail loudly at the builder.
  if (typeof p !== "string" || !p) {
    throw new TypeError("buildPriorReviewBlock: p must be the full prior review output (non-empty string) — the design branch's prior is a reference, never defaulted")
  }
  return [
    "## Prior Review Output (previous round — reference, not the verification list)",
    p,
    "",
    "## Agent Response (fix claims — reference only)",
    response,
    "",
    "## Instructions",
    "1. This round is a FULL review at the same standard as the first: the system prompt's complete criteria apply, and every document in the review scope is read in full.",
    "2. The prior review output above is a reference, not the verification list: report an item as still open only where the current file state shows it, and report anything new you find.",
    "3. Evidence rule: every finding MUST quote the exact line content from THIS round's `read` output — one CONTIGUOUS excerpt, quoted exactly as it stands. Line numbers alone are NOT evidence.",
    "",
  ].join("\n")
}
