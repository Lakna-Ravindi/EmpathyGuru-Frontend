// src/components/common/LearningReminderBubble.jsx
import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, BookOpen, Sparkles, X } from "lucide-react";
import { getOverallProgress, getProgress } from "../../api/progressApi";
import useChatStore from "../../store/chatStore";
import {
  REMINDER_POLL_MS,
  REMINDER_SNOOZE_MS,
  pickIncompleteLearningTarget,
  shouldShowReminderOnRoute,
} from "../../utils/learningReminder";

export default function LearningReminderBubble() {
  const location = useLocation();
  const navigate = useNavigate();
  const messages = useChatStore((state) => state.messages);

  const [target, setTarget] = useState(null);
  const [expanded, setExpanded] = useState(false);
  const [snoozedUntil, setSnoozedUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  const isEligibleRoute = shouldShowReminderOnRoute(
    location.pathname,
    location.search,
    messages
  );

  const refreshReminder = useCallback(async () => {
    try {
      const overall = await getOverallProgress();
      const baseTarget = pickIncompleteLearningTarget(overall);
      if (!baseTarget) {
        setTarget(null);
        return;
      }
      const skillDetail = await getProgress(baseTarget.skillId).catch(() => null);
      const enriched = pickIncompleteLearningTarget(overall, skillDetail);
      setTarget(enriched || baseTarget);
    } catch {
      // Fail silently; never block navigation or chat if progress fetch fails
    }
  }, []);

  // Fetch real progress when entering an eligible route and poll periodically
  useEffect(() => {
    if (!isEligibleRoute) return undefined;
    void refreshReminder();
    const pollTimer = window.setInterval(() => {
      void refreshReminder();
    }, REMINDER_POLL_MS);
    return () => window.clearInterval(pollTimer);
  }, [isEligibleRoute, refreshReminder]);

  // Re-evaluate snooze timer so the reminder bubble re-surfaces frequently
  useEffect(() => {
    if (!snoozedUntil) return undefined;
    const remaining = snoozedUntil - Date.now();
    if (remaining <= 0) {
      setSnoozedUntil(0);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setNow(Date.now());
      setSnoozedUntil(0);
      if (isEligibleRoute) {
        void refreshReminder();
      }
    }, remaining + 50);
    return () => window.clearTimeout(timer);
  }, [snoozedUntil, isEligibleRoute, refreshReminder]);

  const isSnoozed = snoozedUntil > now;
  if (!isEligibleRoute || !target || isSnoozed) {
    return null;
  }

  const isChatRoute = location.pathname === "/chat";
  const handleContinue = () => {
    setExpanded(false);
    navigate(`/content?skill=${encodeURIComponent(target.skillId)}`);
  };

  const handleSnooze = (event) => {
    event.stopPropagation();
    setExpanded(false);
    const nextTime = Date.now() + REMINDER_SNOOZE_MS;
    setNow(Date.now());
    setSnoozedUntil(nextTime);
  };

  return (
    <aside
      aria-label="Learning reminder"
      className={`fixed z-[60] flex flex-col items-end gap-2 ${
        isChatRoute
          ? "bottom-28 right-4 sm:bottom-28 sm:right-6"
          : "bottom-20 right-4 md:bottom-6 md:right-6"
      }`}
    >
      {expanded && (
        <div
          role="region"
          aria-label="Incomplete learning reminder details"
          className="w-72 sm:w-80 rounded-3xl border border-[var(--content-card-border,#e5e7eb)] bg-white/95 p-4 shadow-xl backdrop-blur-md text-gray-900"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--app-accent-subtle,rgba(147,51,234,0.14))] text-[var(--app-accent,#9333ea)]">
                <BookOpen size={14} aria-hidden="true" />
              </span>
              <span className="text-xs font-bold uppercase tracking-wide text-[var(--app-accent,#9333ea)]">
                Learning Reminder
              </span>
            </div>
            <button
              type="button"
              onClick={handleSnooze}
              aria-label="Remind me later"
              title="Remind me later"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors"
            >
              <X size={14} />
            </button>
          </div>

          <p className="mt-2.5 text-sm font-semibold text-gray-900 leading-snug">
            {target.skillTitle}
          </p>

          {target.nextObjectiveTitle ? (
            <p className="mt-1 text-xs text-gray-600 leading-relaxed">
              Next objective: <span className="font-medium text-gray-800">{target.nextObjectiveTitle}</span>
            </p>
          ) : (
            <p className="mt-1 text-xs text-gray-600">
              {target.incompleteSkillsCount} of {target.totalSkillsCount} skills still in progress.
            </p>
          )}

          <div className="mt-2.5 flex items-center gap-2">
            <div
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-200"
              role="progressbar"
              aria-valuenow={target.skillProgress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${target.skillTitle} ${target.skillProgress}% complete`}
            >
              <div
                className="h-full rounded-full bg-[var(--app-accent,#9333ea)] transition-all"
                style={{ width: `${target.skillProgress}%` }}
              />
            </div>
            <span className="text-[11px] font-semibold text-gray-700">
              {target.skillProgress}%
            </span>
          </div>

          <div className="mt-3.5 flex items-center gap-2">
            <button
              type="button"
              onClick={handleContinue}
              className="btn-primary flex-1 inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold shadow-xs transition-colors"
            >
              <span>Continue Learning</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleSnooze}
              className="rounded-full border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors"
            >
              Later
            </button>
          </div>
        </div>
      )}

      {/* Floating Bubble Button */}
      <div className="flex items-center gap-1 rounded-full bg-[var(--app-accent,#9333ea)] p-1 shadow-lg ring-2 ring-white/80">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
        >
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
          </span>
          <Sparkles size={13} aria-hidden="true" />
          <span className="max-w-[170px] truncate">
            {target.skillProgress > 0
              ? `Resume: ${target.skillTitle} (${target.skillProgress}%)`
              : `Continue Learning (${target.incompleteSkillsCount} left)`}
          </span>
        </button>
        <button
          type="button"
          onClick={handleSnooze}
          aria-label="Dismiss reminder for now"
          title="Remind me later"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-white/80 hover:bg-white/20 hover:text-white transition-colors"
        >
          <X size={13} />
        </button>
      </div>
    </aside>
  );
}
