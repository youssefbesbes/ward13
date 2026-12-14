import React from "react";
import { Audio } from "@remotion/media";
import { loadFont } from "@remotion/fonts";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import {
  AbsoluteFill,
  Composition,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { AI, Close, F1, F2, F3, F4, Gap, Hook, Impact, Problem, Solution } from "./Scenes";
import {
  CAPTIONS,
  FPS,
  ORDER,
  SceneId,
  TOTAL_FRAMES,
  TRANSITION,
  VO_DELAY,
  cue,
  sceneFrames,
  voFrames,
} from "./timing";
import { C, FONT } from "./ui";

const fonts = [
  ["Space Grotesk", "space-grotesk-latin-400-normal.woff2", "400"],
  ["Space Grotesk", "space-grotesk-latin-500-normal.woff2", "500"],
  ["Space Grotesk", "space-grotesk-latin-700-normal.woff2", "700"],
  ["Space Grotesk", "space-grotesk-latin-700-normal.woff2", "600"],
  ["Noto Sans Arabic", "noto-sans-arabic-arabic-700-normal.woff2", "400"],
  ["Noto Sans Arabic", "noto-sans-arabic-arabic-700-normal.woff2", "700"],
] as const;
fonts.forEach(([family, file, weight]) => {
  loadFont({ family, url: staticFile(`fonts/${file}`), weight });
});

const SCENES: Record<SceneId, React.FC> = {
  hook: Hook,
  problem: Problem,
  gap: Gap,
  solution: Solution,
  f1: F1,
  f2: F2,
  f3: F3,
  f4: F4,
  ai: AI,
  impact: Impact,
  close: Close,
};

const Captions: React.FC<{ id: SceneId }> = ({ id }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const lines = CAPTIONS[id];
  let idx = -1;
  for (let i = 0; i < lines.length; i++) if (t >= cue(id, i) - 0.05) idx = i;
  const end = (VO_DELAY + voFrames(id)) / fps + 0.3;
  if (idx < 0 || t > end) return null;
  const start = cue(id, idx);
  const o = interpolate(t, [start - 0.05, start + 0.15], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 56 }}>
      <div
        style={{
          opacity: o,
          maxWidth: 1500,
          textAlign: "center",
          fontFamily: FONT,
          fontSize: 40,
          fontWeight: 500,
          lineHeight: 1.3,
          color: C.ink,
          background: "rgba(5,8,18,0.72)",
          padding: "14px 30px",
          borderRadius: 16,
        }}
      >
        {lines[idx]}
      </div>
    </AbsoluteFill>
  );
};

const SceneWithVoice: React.FC<{ id: SceneId }> = ({ id }) => {
  const Comp = SCENES[id];
  return (
    <AbsoluteFill>
      <Comp />
      <Captions id={id} />
      <Sequence from={VO_DELAY} name={`VO ${id}`}>
        <Audio src={staticFile(`vo/${id}.wav`)} />
      </Sequence>
    </AbsoluteFill>
  );
};

const Progress: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        height: 6,
        width: `${(frame / durationInFrames) * 100}%`,
        background: `linear-gradient(90deg, ${C.gold}, #ff7a1a)`,
      }}
    />
  );
};

const MusicBed: React.FC = () => {
  const { durationInFrames } = useVideoConfig();
  return (
    <Audio
      src={staticFile("music.wav")}
      volume={(f) =>
        interpolate(f, [0, 20, durationInFrames - 60, durationInFrames], [0, 0.22, 0.22, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      }
    />
  );
};

export const Main: React.FC = () => (
  <AbsoluteFill style={{ background: C.bg }}>
    <TransitionSeries>
      {ORDER.flatMap((id, i) => {
        const seq = (
          <TransitionSeries.Sequence key={id} name={id} durationInFrames={sceneFrames(id)}>
            <SceneWithVoice id={id} />
          </TransitionSeries.Sequence>
        );
        if (i === ORDER.length - 1) return [seq];
        const pres = id === "gap" || id === "f4" ? fade() : i % 2 ? slide({ direction: "from-right" }) : fade();
        return [
          seq,
          <TransitionSeries.Transition
            key={`t-${id}`}
            presentation={pres}
            timing={linearTiming({ durationInFrames: TRANSITION })}
          />,
        ];
      })}
    </TransitionSeries>
    <MusicBed />
    <Progress />
  </AbsoluteFill>
);

export const MainComposition = () => (
  <Composition
    id="Proposal"
    component={Main}
    durationInFrames={TOTAL_FRAMES}
    fps={FPS}
    width={1920}
    height={1080}
  />
);
