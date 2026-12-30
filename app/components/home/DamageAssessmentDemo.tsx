"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { RotateCcw, ScanSearch, StepForward } from "lucide-react";
import type { AiAssessorDecision } from "@/app/lib/staff-workflow-core";
import { Reveal } from "./Reveal";
import {
  AI_ASSESSMENT_FIELDS,
  ASSESSOR_DECISIONS,
  DAMAGE_REVIEW_STEPS,
} from "./home-data";

export function DamageAssessmentDemo() {
  const reduceMotion = useReducedMotion();
  const [stepIndex, setStepIndex] = useState(0);
  const [decision, setDecision] = useState<AiAssessorDecision>("Pending");

  const active = DAMAGE_REVIEW_STEPS[stepIndex] ?? DAMAGE_REVIEW_STEPS[0];
  const revealedThrough = active.revealFieldsThrough;
  const progress = ((stepIndex + 1) / DAMAGE_REVIEW_STEPS.length) * 100;
  const decisionCopy = ASSESSOR_DECISIONS.find(
    (option) => option.value === decision
  )?.description;

  function advance() {
    const next = Math.min(stepIndex + 1, DAMAGE_REVIEW_STEPS.length - 1);
    const nextStep = DAMAGE_REVIEW_STEPS[next];
    setStepIndex(next);
    if (nextStep?.id === "pending" && nextStep.decision) {
      setDecision(nextStep.decision);
    }
  }

  function reset() {
    setStepIndex(0);
    setDecision("Pending");
  }

  function chooseDecision(value: AiAssessorDecision) {
    setDecision(value);
    const decideIndex = DAMAGE_REVIEW_STEPS.findIndex(
      (step) => step.id === "decide"
    );
    if (decideIndex >= 0) setStepIndex(decideIndex);
  }

  function selectStep(index: number) {
    const step = DAMAGE_REVIEW_STEPS[index];
    setStepIndex(index);
    if (step?.id === "pending" && step.decision) {
      setDecision(step.decision);
    }
  }

  return (
    <section
      className="bg-navy text-card"
      aria-labelledby="damage-assessment-heading"
      id="damage-assessment"
    >
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <Reveal className="space-y-4 lg:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan">
              Damage Assessments
            </p>
            <h2
              id="damage-assessment-heading"
              className="font-display text-3xl tracking-tight sm:text-4xl"
            >
              Review damage and record a decision
            </h2>
            <p className="text-sm leading-relaxed text-card/65 sm:text-base">
              When a claim needs a damage review, your surveyor checks the
              details and chooses Pending, Accepted, Edited, or Rejected.
            </p>
            <p className="inline-flex items-center gap-2 rounded-md border border-card/15 bg-card/5 px-3 py-2 text-xs text-card/70">
              <ScanSearch className="h-3.5 w-3.5 text-cyan" aria-hidden="true" />
              Part of Claims for your company
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={advance}
                disabled={stepIndex >= DAMAGE_REVIEW_STEPS.length - 1}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan px-4 py-2.5 text-sm font-semibold text-navy transition hover:bg-cyan/90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <StepForward className="h-4 w-4" aria-hidden="true" />
                Next step
              </button>
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center gap-2 rounded-lg border border-card/25 px-4 py-2.5 text-sm font-semibold text-card transition hover:bg-card/10"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Replay
              </button>
            </div>
          </Reveal>

          <Reveal className="lg:col-span-8" delay={0.05}>
            <div className="overflow-hidden rounded-xl border border-card/15 bg-card/5">
              <div className="border-b border-card/10 px-4 py-3 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-cyan">
                      Damage Assessments
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-card">
                      Surveyor review
                    </p>
                  </div>
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={decision}
                      initial={reduceMotion ? false : { opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduceMotion ? undefined : { opacity: 0 }}
                      className="rounded-md bg-gold/20 px-2 py-1 text-[11px] font-semibold text-gold"
                    >
                      Decision: {decision}
                    </motion.span>
                  </AnimatePresence>
                </div>
                <div
                  className="mt-3 h-1.5 overflow-hidden rounded-full bg-card/15"
                  role="progressbar"
                  aria-valuemin={1}
                  aria-valuemax={DAMAGE_REVIEW_STEPS.length}
                  aria-valuenow={stepIndex + 1}
                  aria-label="Damage review progress"
                >
                  <motion.div
                    className="h-full rounded-full bg-cyan"
                    animate={{ width: `${progress}%` }}
                    transition={{ duration: reduceMotion ? 0 : 0.35 }}
                  />
                </div>
              </div>

              <div className="grid gap-0 lg:grid-cols-2">
                <div className="border-b border-card/10 p-4 sm:p-5 lg:border-b-0 lg:border-r lg:border-card/10">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-card/45">
                    Review steps
                  </p>
                  <ol className="mt-3 space-y-2">
                    {DAMAGE_REVIEW_STEPS.map((step, index) => {
                      const selected = index === stepIndex;
                      const done = index <= stepIndex;
                      return (
                        <li key={step.id}>
                          <button
                            type="button"
                            onClick={() => selectStep(index)}
                            aria-current={selected ? "step" : undefined}
                            className={`flex w-full items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan ${
                              selected
                                ? "border-cyan/40 bg-cyan/10"
                                : done
                                  ? "border-card/15 bg-card/5 hover:border-card/30"
                                  : "border-transparent hover:border-card/20"
                            }`}
                          >
                            <span
                              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-semibold ${
                                done
                                  ? "bg-cyan text-navy"
                                  : "bg-card/15 text-card/50"
                              }`}
                            >
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            <span className="min-w-0">
                              <span className="block text-sm font-semibold text-card">
                                {step.title}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </div>

                <div className="p-4 sm:p-5">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={active.id}
                      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduceMotion ? undefined : { opacity: 0 }}
                      transition={{ duration: 0.22 }}
                      className="space-y-4"
                    >
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan">
                          Current step
                        </p>
                        <p className="mt-1 text-xl font-semibold text-card">
                          {active.title}
                        </p>
                        <p className="mt-2 text-sm leading-relaxed text-card/65">
                          {active.description}
                        </p>
                        <p className="mt-2 text-[11px] text-card/55">
                          {active.fieldFocus}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-card/45">
                          What the surveyor reviews
                        </p>
                        <ul className="mt-2 space-y-1.5">
                          {AI_ASSESSMENT_FIELDS.map((field, index) => {
                            const visible = index <= revealedThrough;
                            const justRevealed =
                              visible && index === revealedThrough;
                            return (
                              <li
                                key={field.key}
                                className={`relative overflow-hidden rounded-md border px-3 py-2 text-[11px] transition ${
                                  visible
                                    ? "border-cyan/25 bg-cyan/10 text-card"
                                    : "border-card/10 bg-card/5 text-card/40"
                                }`}
                              >
                                {justRevealed && !reduceMotion ? (
                                  <motion.span
                                    className="pointer-events-none absolute inset-0 bg-cyan/35"
                                    initial={{ opacity: 0.7 }}
                                    animate={{ opacity: 0 }}
                                    transition={{ duration: 0.7 }}
                                    aria-hidden="true"
                                  />
                                ) : null}
                                <span className="relative flex items-start justify-between gap-3">
                                  <span className="font-semibold">
                                    {field.label}
                                  </span>
                                  <span className="text-right">{field.value}</span>
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      </div>

                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-card/45">
                          Choose a decision
                        </p>
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          {ASSESSOR_DECISIONS.map((option) => {
                            const selected = decision === option.value;
                            return (
                              <button
                                key={option.value}
                                type="button"
                                onClick={() => chooseDecision(option.value)}
                                aria-pressed={selected}
                                className={`rounded-lg border px-3 py-2 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan ${
                                  selected
                                    ? "border-gold/50 bg-gold/15 text-gold"
                                    : "border-card/15 bg-card/5 text-card hover:border-card/30"
                                }`}
                              >
                                <span className="block text-xs font-semibold">
                                  {option.value}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                        <AnimatePresence mode="wait">
                          <motion.p
                            key={decision}
                            initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={reduceMotion ? undefined : { opacity: 0 }}
                            className="mt-2 text-xs leading-relaxed text-card/60"
                          >
                            {decisionCopy}
                          </motion.p>
                        </AnimatePresence>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
