"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Pause, Play } from "lucide-react";
import { PLATFORM_MODULES } from "./home-data";

export function HeroModulesPreview() {
  const reduceMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoCycle, setAutoCycle] = useState(true);
  const [pausedByFocus, setPausedByFocus] = useState(false);

  useEffect(() => {
    if (reduceMotion || !autoCycle || pausedByFocus) return;
    const timer = window.setInterval(() => {
      setActiveIndex((value) => (value + 1) % PLATFORM_MODULES.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [reduceMotion, autoCycle, pausedByFocus]);

  function selectModule(index: number) {
    setAutoCycle(false);
    setActiveIndex(index);
  }

  const active = PLATFORM_MODULES[activeIndex] ?? PLATFORM_MODULES[0];
  const ActiveIcon = active.icon;

  return (
    <div
      className="ml-auto w-full max-w-sm overflow-hidden rounded-xl border border-card/20 bg-midnight/90 shadow-[0_20px_50px_rgba(4,19,34,0.45)] backdrop-blur-md"
      aria-label="What you can do in your company space"
      onMouseEnter={() => setPausedByFocus(true)}
      onMouseLeave={() => setPausedByFocus(false)}
      onFocusCapture={() => setPausedByFocus(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setPausedByFocus(false);
        }
      }}
    >
      <div className="flex items-start justify-between gap-3 border-b border-card/15 px-4 py-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-cyan">
            Inside your company
          </p>
          <p className="mt-0.5 text-sm font-semibold text-card">
            Tools your team uses every day
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAutoCycle((value) => !value)}
          aria-pressed={autoCycle}
          aria-label={autoCycle ? "Pause" : "Play"}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-card/20 bg-card/10 text-card transition hover:bg-card/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan"
        >
          {autoCycle ? (
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      <div className="grid grid-cols-3 gap-1.5 p-3">
        {PLATFORM_MODULES.map((module, index) => {
          const Icon = module.icon;
          const selected = index === activeIndex;
          return (
            <button
              key={module.id}
              type="button"
              onClick={() => selectModule(index)}
              aria-pressed={selected}
              className="relative flex min-h-[4.75rem] flex-col justify-between rounded-lg border border-card/15 bg-card/10 px-2 py-2.5 text-left transition hover:border-card/30 hover:bg-card/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan"
            >
              {selected ? (
                <motion.span
                  layoutId={reduceMotion ? undefined : "hero-module-active"}
                  className="absolute inset-0 rounded-lg border border-cyan/50 bg-cyan/20"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              ) : null}
              <Icon
                className={`relative z-10 h-3.5 w-3.5 ${selected ? "text-cyan" : "text-card/80"}`}
                aria-hidden="true"
              />
              <span className="relative z-10 mt-1.5 block text-[11px] font-semibold leading-tight text-card">
                {module.label}
              </span>
            </button>
          );
        })}
      </div>

      <div className="border-t border-card/15 px-4 py-3">
        <div className="min-h-[6.5rem]">
          <AnimatePresence mode="wait">
            <motion.div
              key={active.id}
              initial={reduceMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
              className="space-y-2"
            >
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-primary text-card">
                  <ActiveIcon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-card">{active.label}</p>
                  <p className="text-[11px] text-card/80">{active.group}</p>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-card/85">
                {active.summary}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
