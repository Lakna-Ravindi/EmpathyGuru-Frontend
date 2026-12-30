import test from "node:test";
import assert from "node:assert/strict";
import {
  isGeneralEmpathyChatActive,
  pickIncompleteLearningTarget,
  shouldShowReminderOnRoute,
} from "../utils/learningReminder.js";

test("shouldShowReminderOnRoute shows on non-learning tabs and general empathy chat, hides on active learning routes", () => {
  assert.equal(shouldShowReminderOnRoute("/dashboard", "", []), true);
  assert.equal(shouldShowReminderOnRoute("/history", "", []), true);
  assert.equal(shouldShowReminderOnRoute("/settings", "", []), true);
  assert.equal(shouldShowReminderOnRoute("/content", "", []), false);
  assert.equal(shouldShowReminderOnRoute("/content", "?skill=skill_01", []), false);
  assert.equal(shouldShowReminderOnRoute("/quiz", "?skill=skill_01&item=q1", []), false);

  const generalEmpathyMessages = [
    { id: 1, role: "assistant", content: "Hi! How are you feeling today?" },
    { id: 2, role: "user", content: "I feel stressed about exams." },
    { id: 3, role: "assistant", content: "It's completely understandable to feel that way." },
  ];
  assert.equal(isGeneralEmpathyChatActive("/chat", generalEmpathyMessages), true);
  assert.equal(shouldShowReminderOnRoute("/chat", "", generalEmpathyMessages), true);

  const activeCurriculumMessages = [
    ...generalEmpathyMessages,
    { id: 4, role: "assistant", content: "Ready for the next step?", flowAction: "learn", flowHandled: false },
  ];
  assert.equal(isGeneralEmpathyChatActive("/chat", activeCurriculumMessages), false);
  assert.equal(shouldShowReminderOnRoute("/chat", "", activeCurriculumMessages), false);

  const handledCurriculumMessages = [
    ...generalEmpathyMessages,
    { id: 4, role: "assistant", content: "Ready for the next step?", flowAction: "learn", flowHandled: true },
  ];
  assert.equal(isGeneralEmpathyChatActive("/chat", handledCurriculumMessages), true);

  // Older unhandled curriculum message followed by a general empathy reply should still show reminder
  const switchedToGeneralEmpathyMessages = [
    { id: 4, role: "assistant", content: "Ready for the next step?", flowAction: "learn", flowHandled: false },
    { id: 5, role: "user", content: "Actually I just feel overwhelmed today." },
    { id: 6, role: "assistant", content: "I hear you. Let's talk through how you're feeling." },
  ];
  assert.equal(isGeneralEmpathyChatActive("/chat", switchedToGeneralEmpathyMessages), true);
  assert.equal(shouldShowReminderOnRoute("/chat", "", switchedToGeneralEmpathyMessages), true);
});

test("pickIncompleteLearningTarget selects in-progress skill and next incomplete objective", () => {
  const overall = {
    skills: [
      { skill_id: "skill_01", title: "Calming the Body and Mind", progress: 100 },
      { skill_id: "skill_02", title: "Ethical Mindfulness", progress: 45 },
      { skill_id: "skill_03", title: "Emotional Awareness", progress: 0 },
    ],
  };
  const skillProgress = {
    completed_objective_ids: ["obj_02_01"],
    skill: {
      objectives: [
        { objective_id: "obj_02_01", title: "First Objective", completed: true },
        { objective_id: "obj_02_02", title: "Second Objective", completed: false },
      ],
    },
  };

  const target = pickIncompleteLearningTarget(overall, skillProgress);
  assert.equal(target.skillId, "skill_02");
  assert.equal(target.skillProgress, 45);
  assert.equal(target.incompleteSkillsCount, 2);
  assert.equal(target.incompleteObjectivesCount, 1);
  assert.equal(target.nextObjectiveTitle, "Second Objective");

  const allComplete = {
    skills: [
      { skill_id: "skill_01", title: "Calming the Body and Mind", progress: 100 },
      { skill_id: "skill_02", title: "Ethical Mindfulness", progress: 100 },
    ],
  };
  assert.equal(pickIncompleteLearningTarget(allComplete), null);
});
