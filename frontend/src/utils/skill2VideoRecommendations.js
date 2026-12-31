export const SKILL_2_ID = "skill_02";
export const SKILL_2_REEL_VIDEO_ID = "video_02_01";
export const SKILL_2_LATE_ASSIGNMENT_ID = "activity_02_04_late_assignment";

const itemIdOf = (item) =>
  typeof item === "string"
    ? item
    : item?.item_id || item?.activity_id || item?.id || item?.activityId || "";

const toIdSet = (completedItemIds) => {
  if (completedItemIds instanceof Set) return completedItemIds;
  if (Array.isArray(completedItemIds)) return new Set(completedItemIds);
  return new Set();
};

/**
 * Returns the ordered post-video activity recommendations for Skill 2.
 */
export function getSkill2PostVideoRecommendations({
  skillId,
} = {}) {
  if (skillId !== SKILL_2_ID) return [];
  return [];
}
