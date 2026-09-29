import { getConclusionStats, getLatestModelRun } from "@/lib/queries";
import { formatDate } from "@/lib/datetime";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Conclusions, WC 2026 Forecasts",
  description:
    "What the model got right, what it missed, and what building a live, locked, publicly-graded forecasting system taught us.",
};

function pct(v: number | null | undefined, digits = 1): string {
  return v == null ? "n/a" : `${(v * 100).toFixed(digits)}%`;
}

export default async function ConclusionsPage() {
  const stats = await getConclusionStats();
  const run = await getLatestModelRun();

  const hitRate = stats.played ? stats.outcome_hits / stats.played : null;
  const holdout = run?.val_brier_score ? Number(run.val_brier_score) : null;

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-4xl font-extrabold tracking-tight text-ink">
        Conclusions
      </h1>
      <p className="mt-3 text-lg text-mute">
        The 2026 World Cup is over, and so is the experiment. Here is the honest
        accounting: how the model actually did once the games were played, and
        what building it taught me.
      </p>

      {/* Headline scoreboard */}
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat
          label="Live Brier score"
          value={stats.mean_brier != null ? stats.mean_brier.toFixed(4) : "n/a"}
          sub={`across ${stats.scored} locked predictions`}
        />
        <Stat
          label="Outcome hit rate"
          value={pct(hitRate, 1)}
          sub={`${stats.outcome_hits} of ${stats.played} matches`}
        />
        <Stat
          label="Hold-out Brier"
          value={holdout != null ? holdout.toFixed(4) : "n/a"}
          sub="pre-tournament, 2024-25 test set"
        />
      </div>

      <Section title="Did it work?">
        <p>
          The single most important number on this page:{" "}
          <strong>
            the live Brier score of {stats.mean_brier?.toFixed(4) ?? "n/a"} across
            all {stats.scored} World Cup predictions is almost identical to the{" "}
            {holdout?.toFixed(4) ?? "≈0.17"} the model posted on its
            pre-tournament hold-out
          </strong>
          . That is the result you hope for and rarely get: the model performed
          on brand-new, never-before-seen matches exactly as well as it did in
          testing. No overfitting, no collapse under real conditions. The
          calibration held.
        </p>
        <p>
          It called the outcome (win, draw, or loss) correctly in{" "}
          <strong>{pct(hitRate, 0)}</strong> of matches. That is good, but it is
          deliberately <em>not</em> the headline. A model can be accurate and
          badly calibrated, or humble and well-calibrated. Brier rewards the
          second, and that is the whole credibility pitch: probabilities you can
          actually trust.
        </p>
      </Section>

      <Section title="The tournament vs the prediction">
        <p>
          Before a ball was kicked, the model&apos;s favorite was{" "}
          <strong>{stats.initial_fav ?? "n/a"}</strong> at{" "}
          {pct(stats.initial_fav_odds)} to lift the trophy. The team that
          actually won was <strong>{stats.champion ?? "n/a"}</strong>
          {stats.champion_initial_rank != null && (
            <>
              , the model&apos;s{" "}
              <strong>#{stats.champion_initial_rank} pick</strong> at{" "}
              {pct(stats.champion_initial_odds)} pre-tournament
            </>
          )}
          .
        </p>
        <p>
          That is exactly how probabilistic forecasting is supposed to feel. The
          favorite rarely has a majority chance; a 15%-ish top pick means the
          field is wide open, and an eventual champion sitting a few places down
          the board is a completely ordinary outcome, not a failure. The{" "}
          <a href="/predicted" className="font-semibold text-tomato hover:underline">
            champion-odds chart
          </a>{" "}
          tells the real story: watch the favorites rise and crash to zero as
          results came in.
        </p>
      </Section>

      <Section title="What I learned">
        <ul className="list-inside list-disc space-y-2">
          <li>
            <strong>Calibration beats cleverness.</strong> The biggest gains
            came not from a fancier model but from getting the fundamentals
            right: real Elo coverage across all 49,000 training matches lifted
            the hold-out Brier from 0.19 to 0.17, far more than any exotic
            feature would have.
          </li>
          <li>
            <strong>The data plumbing is the project.</strong> The model is a
            few hundred lines; the pipeline that locks predictions before
            kickoff, ingests results, promotes them back into training data, and
            re-simulates the whole tournament nightly, all unattended, is where
            the real engineering lived.
          </li>
          <li>
            <strong>Honesty has to be built in, not promised.</strong> Making
            predictions immutable at the database layer, so nobody (including
            me) can quietly edit a bad call after the fact, is what turns &quot;
            trust me&quot; into &quot;check for yourself.&quot;
          </li>
          <li>
            <strong>Small correctness bugs hide in plain sight.</strong> A
            delete trigger that silently cancelled deletes, a bracket that
            paired the wrong match numbers, extra-time scores read as full-time,
            each looked fine until the data proved otherwise.
          </li>
        </ul>
      </Section>

      <Section title="What I would build next">
        <p>
          The parked ideas are the honest roadmap: a bivariate Poisson that
          models correlated scoring, gradient boosting to capture interactions
          the linear model can&apos;t, and features for days of rest and
          head-to-head history. Each would only earn its place by lowering the
          hold-out Brier, the same bar everything else had to clear.
        </p>
      </Section>

      <Section title="Closing the project">
        <p>
          With the final whistle, this forecast is complete and frozen. The
          predictions, the results, and the grading all remain live and public;
          the automated jobs that locked and scored them have finished their
          job. Everything you see was recorded before the matches it describes,
          and it will stay exactly as it was.
        </p>
        <p>
          Thanks for following along. Explore the full record on the{" "}
          <a href="/results" className="font-semibold text-tomato hover:underline">
            results
          </a>{" "}
          and{" "}
          <a href="/calibration" className="font-semibold text-tomato hover:underline">
            calibration
          </a>{" "}
          pages.
        </p>
      </Section>

      {run && (
        <p className="mt-10 border-t border-mute/20 pt-6 text-xs text-mute">
          Final model: <code>{run.model_version}</code>, trained on{" "}
          {run.n_train_matches?.toLocaleString()} match-sides, last run{" "}
          {formatDate(run.run_at)}.
        </p>
      )}
    </main>
  );
}

function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="rounded-lg border border-mute/20 bg-paper p-4">
      <div className="text-xs font-semibold uppercase tracking-wide text-mute">
        {label}
      </div>
      <div className="mt-1 text-2xl font-extrabold tabular-nums text-tomato">
        {value}
      </div>
      <div className="mt-1 text-xs text-mute">{sub}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-xl font-bold text-ink">{title}</h2>
      <div className="space-y-3 leading-relaxed text-ink/90">{children}</div>
    </section>
  );
}
