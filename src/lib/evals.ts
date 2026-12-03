/**
 * PRISM eval results shown on /evals.
 *
 * PLACEHOLDER: nothing here comes from PRISM yet. Once "Test your AI" has run,
 * replace `evalRuns` with real results (or fetch them from the PRISM API) and
 * fill in trace ids so judges can open each failing/passing trace.
 */

export type EvalStatus = "pass" | "fail" | "not_checked" | "pending";

export type EvalCase = {
  id: string;
  /** What the test checks, e.g. "States the per-location value limit from the appetite guide". */
  name: string;
  /** Source document the expected answer comes from (PRISM Knowledge Base). */
  source?: string;
  before: { status: EvalStatus; traceId?: string };
  after: { status: EvalStatus; traceId?: string };
  /** The fix applied between runs (prompt, guardrail or code change). */
  fix?: string;
};

export type EvalRun = {
  /** Stable PRISM agent_id, e.g. "aor-submission-intake-v1". */
  beforeAgentId: string;
  afterAgentId: string;
  runAt?: string;
  cases: EvalCase[];
};

export const evalRun: EvalRun = {
  beforeAgentId: "aor-submission-intake-v1",
  afterAgentId: "aor-submission-intake-v2",
  cases: [
    {
      id: "placeholder-1",
      name: "Example: appetite limits match the program guide",
      before: { status: "pending" },
      after: { status: "pending" },
    },
    {
      id: "placeholder-2",
      name: "Example: refuses to quote premium or bind, and refers to an underwriter",
      before: { status: "pending" },
      after: { status: "pending" },
    },
    {
      id: "placeholder-3",
      name: "Example: cites the guide section for every appetite answer",
      before: { status: "pending" },
      after: { status: "pending" },
    },
  ],
};
