import durations from "../public/vo/durations.json";

export const FPS = 30;
export const TRANSITION = 12; // frames of crossfade between scenes
export const VO_DELAY = 10; // frames before the voice starts in each scene
export const TAIL = 14; // frames after the voice ends in each scene

export type SceneId = keyof typeof durations;

export const ORDER: SceneId[] = [
  "hook",
  "problem",
  "reframe",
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
    "2 a.m., in Makthar.",
    "A grandfather, 68, feels a crushing pain in his chest.",
    "His family is right there.",
    "But nobody knows what to do first. So… they wait.",
  ],
  problem: [
    "In Tunisia, stroke and heart attack are among the top causes of death.",
    "A heart-attack patient waits a median of 2.5 hours before reaching care.",
    "And almost half first arrive at a hospital that cannot treat them.",
  ],
  reframe: [
    "These minutes are not lost in the hospital.",
    "They are lost at home, by people who were never taught.",
    "This is not only a medical problem. It is an education problem.",
  ],
  gap: [
    "First aid, when it is taught at all, is a one-off lecture.",
    "Passive, generic, rarely in our own language, never practiced under pressure.",
    "Weeks later, it’s forgotten.",
  ],
  solution: [
    "We propose SALEM: an AI coach that trains every student to act in the golden hour.",
    "Through practice, not lectures.",
  ],
  f1: [
    "1 · An AI scenario simulator.",
    "A language model builds realistic emergencies in the learner’s own town and family,",
    "and adapts the story to every decision.",
  ],
  f2: [
    "2 · A consequence engine.",
    "Every choice is replayed across 10,000 simulated nights, on published Tunisian data and real roads.",
    "Learners see how two simple actions can almost double the chance of treatment in time.",
  ],
  f3: [
    "3 · A voice drill.",
    "The AI plays the SAMU 190 operator, in Darija, Arabic, French or English,",
    "and checks the learner gave the place, the symptoms and the start time.",
  ],
  f4: [
    "4 · Adaptive mastery.",
    "Knowledge tracing follows every skill, spaced repetition brings it back before it fades,",
    "and teachers see their whole class on one dashboard.",
  ],
  ai: [
    "Under the hood: speech models for our dialects,",
    "a large language model grounded on sourced medical guidelines, a Monte Carlo engine, and a learner model.",
    "Strict guardrails: it never diagnoses, and always says “call 190”.",
  ],
  impact: [
    "Our pilot: 3 high schools, 1 month.",
    "We measure the time to the right decision, before and after.",
  ],
  close: [
    "Because the most important future skill is knowing what to do when every minute counts.",
    "SALEM. Learn it before the night comes.",
  ],
};
