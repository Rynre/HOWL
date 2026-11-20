const BASES = [
  "First Aid/CPR/AED Instructor",
  "CPR for Professional Rescuers Instructor",
  "Lifeguarding Instructor",
  "Water Safety Instructor",
  "Wilderness First Aid/Survival Skills Instructor",
  "Emergency Medical Response Instructor",
  "Basic Life Support Instructor",
  "Advanced Life Support Instructor",
  "Pediatric Advanced Life Support Instructor",
];

const variants = (base) => [base, `${base} Trainer`, `${base} Trainer Educator`];

export const JOB_LEVELS = BASES.flatMap(variants);

const LEVEL_CATEGORY_COLORS = {
  "Pediatric Advanced Life Support": "bg-pink-100 text-pink-800",
  "Advanced Life Support": "bg-orange-100 text-orange-800",
  "Emergency Medical Response": "bg-red-100 text-red-800",
  "Lifeguarding": "bg-blue-100 text-blue-800",
  "Basic Life Support": "bg-green-100 text-green-800",
  "CPR for Professional Rescuers": "bg-amber-100 text-amber-800",
  "First Aid/CPR/AED": "bg-purple-100 text-purple-800",
  "Water Safety": "bg-cyan-100 text-cyan-800",
};

export function getLevelColor(level) {
  if (!level) return "bg-neutral-100 text-neutral-800";
  for (const key of Object.keys(LEVEL_CATEGORY_COLORS)) {
    if (level.startsWith(key)) return LEVEL_CATEGORY_COLORS[key];
  }
  return "bg-neutral-100 text-neutral-800";
}