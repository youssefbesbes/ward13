import durations from "../public/vo/durations.json";

export const FPS = 30;
export const TRANSITION = 12; // frames of crossfade between scenes
export const VO_DELAY = 10; // frames before the voice starts in each scene
export const TAIL = 14; // frames after the voice ends in each scene

export type SceneId = keyof typeof durations;

export const ORDER: SceneId[] = [
  "hook",
  "problem",
  "gap",
  "solution",
  "f1",
  "f2",
  "f3",
  "f4",
  "ai",
  "impact",
  "close",
];

const extra: Partial<Record<SceneId, number>> = { hook: 6, close: 45 };

export const sceneFrames = (id: SceneId) =>
  Math.ceil(durations[id] * FPS) + VO_DELAY + TAIL + (extra[id] ?? 0);

export const voFrames = (id: SceneId) => Math.ceil(durations[id] * FPS);

export const TOTAL_FRAMES =
  ORDER.reduce((a, id) => a + sceneFrames(id), 0) -
  TRANSITION * (ORDER.length - 1);

export const sceneStart = (id: SceneId) => {
  let t = 0;
  for (const s of ORDER) {
    if (s === id) return t;
    t += sceneFrames(s) - TRANSITION;
  }
  return t;
};

// Captions shown on screen (proper spelling), one entry per sentence group.
export const CAPTIONS: Record<SceneId, string[]> = {
  hook: [
    "15 minutes. 3 jury members.",
    "And one question you never prepared for.",
    "For thousands of Tunisian students, the PFE defense is the first real test of their career.",
    "And most of them rehearse it alone.",
  ],
  problem: [
    "Universities teach the content.",
    "But nobody trains the skill that decides the moment:",
    "explaining your own work, under pressure, to experts looking for its weak points.",
    "The same skill decides job interviews, pitches, and every career after.",
  ],
  gap: [
    "Today, students practice in front of a mirror, or a friend outside their field.",
    "Generic chatbots don’t read your report, and they don’t think like a jury.",
  ],
  solution: ["We propose Difa3: an AI jury that trains you, before the real one."],
  f1: [
    "1 · You upload your report and slides.",
    "A language model with retrieval reads every chapter",
    "and finds the weak points a jury will attack: your method, your choices, your limits.",
  ],
  f2: [
    "2 · Three AI jurors — a technical expert, a methodologist and an industry professional —",
    "question you by voice.",
    "They follow up, and push exactly where your answer is weak.",
  ],
  f3: [
    "3 · Feedback on what matters.",
    "Was your answer correct? Structured? Did you admit the limit, or dodge it?",
    "Then the delivery: filler words, pace, clarity.",
    "Explained in French, English or Darija.",
  ],
  f4: [
    "4 · You train again.",
    "A learner model tracks your weakest skills and builds the next session around them, until you are ready.",
  ],
  ai: [
    "Under the hood: speech recognition, retrieval over your own report,",
    "an LLM playing each juror with question banks for every field,",
    "a scoring rubric we will build with Tunisian professors, and a learner model.",
    "Your data stays private, and we never score your emotions.",
  ],
  impact: [
    "We start with PFE students, then job interviews and pitches, through university career centers.",
    "We measure jury scores and confidence, before and after.",
  ],
  close: [
    "Every student will one day have to defend their work.",
    "Difa3 makes sure it is not the first time.",
    "Your AI jury, before the real one.",
  ],
};

/** Start time (seconds, scene-local) of caption line i, split by length. */
export const cue = (id: SceneId, i: number) => {
  const lines = CAPTIONS[id];
  const total = lines.reduce((a, l) => a + l.length + 12, 0);
  let before = 0;
  for (let k = 0; k < i; k++) before += lines[k].length + 12;
  return VO_DELAY / FPS + (before / total) * durations[id];
};
