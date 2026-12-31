// src/utils/learningReminder.js

export const REMINDER_SNOOZE_MS = 90 * 1000;
export const REMINDER_POLL_MS = 2 * 60 * 1000;

const CURRICULUM_FLOW_ACTIONS = new Set([
  "learn",
  "understanding",
  "content_preview",
  "practice",
  "activity",
  "objective",
  "followup_confirm",
  "personal_practice_invite",
]);

/**
 * Returns true when the user is on /chat in general empathy mode
 * (i.e. the latest assistant message is not an active unhandled curriculum flow step).
 */
export function isGeneralEmpathyChatActive(pathname, messages = []) {
  if (pathname !== "/chat") return false;
  if (!Array.isArray(messages) || messages.length === 0) return true;

  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (msg?.role === "assistant") {
      if (!msg.flowHandled && CURRICULUM_FLOW_ACTIONS.has(msg.flowAction)) {
        return false;
      }
      return true;
    }
  }
  return true;
}

/**
 * Determines whether the reminder bubble should be eligible to display
 * on the current route and chat state.
 */
export function shouldShowReminderOnRoute(pathname, search = "", messages = []) {
  if (!pathname) return false;
  // Hide while actively viewing a skill, quiz, assessment, or activity preview
  if (pathname === "/quiz" || pathname === "/assessment" || pathname === "/activity-preview") {
    return false;
  }
  if (pathname === "/content") {
    const params = new URLSearchParams(search || "");
    if (params.get("skill")) return false;
    return false;
  }
  if (pathname === "/chat") {
    return isGeneralEmpathyChatActive(pathname, messages);
  }
  // All other authenticated tabs (/dashboard, /history, /support, /settings, /study-guide, etc.)
  return true;
}

/**
 * Computes the next incomplete skill and objective summary from real API progress data.
 */
export function pickIncompleteLearningTarget(overallData, skillProgressData = null) {
  const skills = Array.isArray(overallData?.skills) ? overallData.skills : [];
  if (skills.length === 0) return null;

  const normalized = skills
    .filter((s) => s?.skill_id)
    .map((s) => ({
      skillId: s.skill_id,
      title: s.title || s.skill_title || s.skill_id,
      progress: Math.round(Number(s.progress ?? s.percent_complete ?? 0) || 0),
    }));

  const incompleteSkills = normalized.filter((s) => s.progress < 100);
  if (incompleteSkills.length === 0) return null;

  const target =
    incompleteSkills.find((s) => s.progress > 0) || incompleteSkills[0];

  const objectives = Array.isArray(skillProgressData?.skill?.objectives)
    ? skillProgressData.skill.objectives
    : Array.isArray(skillProgressData?.objectives)
      ? skillProgressData.objectives
      : [];

  const completedObjIds = new Set(
    Array.isArray(skillProgressData?.completed_objective_ids)
      ? skillProgressData.completed_objective_ids
      : []
  );

  const incompleteObjectives = objectives.filter((obj) => {
    const objId = obj?.objective_id || obj?.id;
    if (obj?.completed === true) return false;
    if (objId && completedObjIds.has(objId)) return false;
    return true;
  });

  const nextObjective =
    skillProgressData?.next_incomplete_objective ||
    incompleteObjectives[0] ||
    null;

  const enrichedTitle =
    skillProgressData?.skill?.title ||
    skillProgressData?.title ||
    target.title;

  return {
    skillId: target.skillId,
    skillTitle: enrichedTitle,
    skillProgress: target.progress,
    incompleteSkillsCount: incompleteSkills.length,
    totalSkillsCount: normalized.length,
    incompleteObjectivesCount: incompleteObjectives.length,
    nextObjectiveTitle:
      nextObjective?.title || nextObjective?.objective_title || "",
  };
}
