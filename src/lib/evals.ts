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
  /** What the test checks, e.g. "Quotes the correct deductible from the policy". */
  name: string;
  /** Source document the expected answer comes from (PRISM Knowledge Base). */
  source?: string;
  before: { status: EvalStatus; traceId?: string };
  after: { status: EvalStatus; traceId?: string };
  /** The fix applied between runs (prompt, guardrail or code change). */
  fix?: string;
};

export type EvalRun = {
  /** Stable PRISM agent_id, e.g. "agentsofrisk-v1". */
  beforeAgentId: string;
  afterAgentId: string;
  runAt?: string;
  cases: EvalCase[];
};

export const evalRun: EvalRun = {
  beforeAgentId: "agentsofrisk-v1",
  afterAgentId: "agentsofrisk-v2",
  cases: [
    {
      id: "placeholder-1",
      name: "Example: limits and deductibles match the policy document",
      before: { status: "pending" },
      after: { status: "pending" },
    },
    {
      id: "placeholder-2",
      name: "Example: refuses or escalates when coverage is unclear",
      before: { status: "pending" },
      after: { status: "pending" },
    },
    {
      id: "placeholder-3",
      name: "Example: cites the source clause for every coverage answer",
      before: { status: "pending" },
      after: { status: "pending" },
    },
  ],
};
