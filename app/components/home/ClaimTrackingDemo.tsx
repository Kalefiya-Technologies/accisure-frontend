"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Pause, Play, RotateCcw, StepForward } from "lucide-react";
import type { ClaimStatus } from "@/app/lib/insurance-ops-types";
import { Reveal } from "./Reveal";
import { CLAIM_BRANCH_STATUSES, CLAIM_WORKFLOW_STATUSES } from "./home-data";

export function ClaimTrackingDemo() {
  const reduceMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement | null>(null);
  const hasAutoStartedRef = useRef(false);

  const [stageIndex, setStageIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [branchStatus, setBranchStatus] = useState<ClaimStatus | null>(null);
  const stageIndexRef = useRef(0);

  const isAtEnd = stageIndex >= CLAIM_WORKFLOW_STATUSES.length - 1;
  const current =
    CLAIM_WORKFLOW_STATUSES[stageIndex] ?? CLAIM_WORKFLOW_STATUSES[0];
  const activeBranch = CLAIM_BRANCH_STATUSES.find(
    (branch) => branch.status === branchStatus
  );
  const progress =
    ((stageIndex + 1) / CLAIM_WORKFLOW_STATUSES.length) * 100;

  useEffect(() => {
    stageIndexRef.current = stageIndex;
  }, [stageIndex]);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || reduceMotion) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting || hasAutoStartedRef.current) return;
        hasAutoStartedRef.current = true;
        setPlaying(true);
      },
      { threshold: 0.35 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [reduceMotion]);

  useEffect(() => {
    if (!playing || reduceMotion) return;

    const timer = window.setInterval(() => {
      const currentIndex = stageIndexRef.current;
      if (currentIndex >= CLAIM_WORKFLOW_STATUSES.length - 1) {
        setPlaying(false);
        return;
      }
      const next = currentIndex + 1;
      stageIndexRef.current = next;
      setStageIndex(next);
      if (next >= CLAIM_WORKFLOW_STATUSES.length - 1) {
        setPlaying(false);
      }
    }, 2600);

    return () => window.clearInterval(timer);
  }, [playing, reduceMotion]);

  function togglePlay() {
    if (playing) {
      setPlaying(false);
      return;
    }
    setBranchStatus(null);
    if (isAtEnd) {
      setStageIndex(0);
    }
    setPlaying(true);
  }

  function advance() {
    setPlaying(false);
    setBranchStatus(null);
    setStageIndex((value) =>
      Math.min(value + 1, CLAIM_WORKFLOW_STATUSES.length - 1)
    );
  }

  function reset() {
    setBranchStatus(null);
    setStageIndex(0);
    setPlaying(true);
    hasAutoStartedRef.current = true;
  }

  function selectStage(index: number) {
    setPlaying(false);
    setBranchStatus(null);
    setStageIndex(index);
  }

  function selectBranch(status: ClaimStatus) {
    setPlaying(false);
    setBranchStatus(status);
    const underReview = CLAIM_WORKFLOW_STATUSES.findIndex(
      (stage) => stage.status === "Under Review"
    );
    if (underReview >= 0) setStageIndex(underReview);
  }

  return (
    <section
      ref={sectionRef}
      className="border-b border-navy/8 bg-page"
      aria-labelledby="claim-tracking-heading"
      id="claim-workflow"
    >
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <Reveal className="space-y-4 lg:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
              Claims
            </p>
            <h2
              id="claim-tracking-heading"
              className="font-display text-3xl tracking-tight text-navy sm:text-4xl"
            >
              Follow a claim from start to finish
            </h2>
            <p className="text-sm leading-relaxed text-navy/65 sm:text-base">
              See how a claim moves through your company—who handles it, and
              what happens next at each step.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={togglePlay}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-card transition hover:bg-primary/90"
              >
                {playing ? (
                  <Pause className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4" aria-hidden="true" />
                )}
                {playing ? "Pause" : isAtEnd ? "Replay from start" : "Play"}
              </button>
              <button
                type="button"
                onClick={advance}
                disabled={isAtEnd}
                className="inline-flex items-center gap-2 rounded-lg border border-navy/15 px-4 py-2.5 text-sm font-semibold text-navy transition hover:bg-mist disabled:cursor-not-allowed disabled:opacity-40"
              >
                <StepForward className="h-4 w-4" aria-hidden="true" />
                Next
              </button>
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center gap-2 rounded-lg border border-navy/15 px-4 py-2.5 text-sm font-semibold text-navy transition hover:bg-mist"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Replay
              </button>
            </div>
          </Reveal>

          <Reveal className="lg:col-span-8" delay={0.05}>
            <div className="overflow-hidden rounded-xl border border-navy/10 bg-card shadow-sm">
              <div className="border-b border-navy/8 bg-page/80 px-4 py-3 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">
                      Claims
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-navy">
                      How a claim progresses
                    </p>
                  </div>
                  <p className="text-[11px] text-navy/45">
                    Step {stageIndex + 1} of {CLAIM_WORKFLOW_STATUSES.length}
                  </p>
                </div>
                <div
                  className="mt-3 h-1.5 overflow-hidden rounded-full bg-navy/10"
                  role="progressbar"
                  aria-valuemin={1}
                  aria-valuemax={CLAIM_WORKFLOW_STATUSES.length}
                  aria-valuenow={stageIndex + 1}
                  aria-label="Claim workflow progress"
                >
                  <motion.div
                    className="h-full rounded-full bg-primary"
                    animate={{ width: `${progress}%` }}
                    transition={{ duration: reduceMotion ? 0 : 0.35 }}
                  />
                </div>
              </div>

              <div className="grid gap-0 lg:grid-cols-[1.05fr_0.95fr]">
                <ol className="space-y-1.5 border-b border-navy/8 p-4 sm:p-5 lg:border-b-0 lg:border-r">
                  {CLAIM_WORKFLOW_STATUSES.map((stage, index) => {
                    const isCurrent = index === stageIndex && !branchStatus;
                    const done = index < stageIndex;
                    return (
                      <li key={stage.status}>
                        <button
                          type="button"
                          onClick={() => selectStage(index)}
                          aria-current={isCurrent ? "step" : undefined}
                          className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                            isCurrent
                              ? "border-cyan/40 bg-cyan/5"
                              : done
                                ? "border-navy/8 bg-page hover:border-navy/20"
                                : "border-transparent hover:border-navy/15 hover:bg-page"
                          }`}
                        >
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-semibold ${
                              isCurrent || done
                                ? "bg-navy text-card"
                                : "bg-mist text-navy/45"
                            }`}
                          >
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold text-navy">
                              {stage.status}
                            </span>
                            {isCurrent ? (
                              <span className="text-[11px] font-medium text-accent">
                                Current status
                              </span>
                            ) : null}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>

                <div className="p-4 sm:p-5">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={branchStatus ?? current.status}
                      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                      transition={{ duration: 0.25 }}
                      className="space-y-4"
                    >
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">
                          {branchStatus ? "Another path" : "Where the claim is now"}
                        </p>
                        <p className="mt-1 font-display text-3xl tracking-tight text-navy">
                          {branchStatus ?? current.status}
                        </p>
                        <p className="mt-2 text-sm leading-relaxed text-navy/65">
                          {activeBranch?.when ?? current.description}
                        </p>
                      </div>

                      <dl className="grid gap-3 rounded-lg border border-navy/10 bg-page p-3 text-sm">
                        <div>
                          <dt className="text-xs text-navy/45">
                            {branchStatus ? "Starts from" : "Handled by"}
                          </dt>
                          <dd className="mt-0.5 font-semibold text-navy">
                            {branchStatus
                              ? "Under Review"
                              : current.actorRole}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-navy/45">Where you work</dt>
                          <dd className="mt-0.5 font-semibold text-navy">
                            {activeBranch?.workspaceModule ??
                              current.workspaceModule}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-navy/45">
                            {branchStatus ? "Then returns to" : "What happens next"}
                          </dt>
                          <dd className="mt-0.5 text-navy/75">
                            {activeBranch
                              ? `${activeBranch.returnsTo} after follow-up`
                              : current.nextHint}
                          </dd>
                        </div>
                      </dl>

                      {!branchStatus &&
                      current.status === "Assessment Pending" ? (
                        <p className="rounded-lg border border-cyan/30 bg-cyan/5 px-3 py-2 text-xs leading-relaxed text-navy/75">
                          Next, a surveyor reviews the damage in{" "}
                          <span className="font-semibold">Damage Assessments</span>{" "}
                          and records a decision.
                        </p>
                      ) : null}

                      {branchStatus ? (
                        <button
                          type="button"
                          onClick={() => setBranchStatus(null)}
                          className="text-xs font-semibold text-primary hover:underline"
                        >
                          Back to the main claim path
                        </button>
                      ) : null}
                    </motion.div>
                  </AnimatePresence>

                  <div className="mt-5 border-t border-navy/8 pt-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy/45">
                      Other paths from Under Review
                    </p>
                    <ul className="mt-2 space-y-2">
                      {CLAIM_BRANCH_STATUSES.map((branch) => {
                        const selected = branchStatus === branch.status;
                        return (
                          <li key={branch.status}>
                            <button
                              type="button"
                              onClick={() => selectBranch(branch.status)}
                              aria-pressed={selected}
                              className={`w-full rounded-md border px-3 py-2 text-left text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                                selected
                                  ? "border-cyan/40 bg-cyan/5 text-navy"
                                  : "border-dashed border-navy/15 text-navy/65 hover:border-navy/30 hover:bg-page"
                              }`}
                            >
                              <span className="font-semibold text-navy">
                                {branch.status}
                              </span>
                              <span className="mt-0.5 block">{branch.when}</span>
                              <span className="mt-1 block font-medium text-navy/55">
                                Handled in {branch.workspaceModule}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
