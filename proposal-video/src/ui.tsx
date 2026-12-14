import React from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export const C = {
  bg: "#070b18",
  bg2: "#0f1630",
  ink: "#f4f1ea",
  dim: "#9aa3c0",
  gold: "#ffb02e",
  red: "#ff4d5a",
  teal: "#2bd4a8",
  blue: "#5b8cff",
  line: "rgba(255,255,255,0.10)",
};

export const FONT = "Space Grotesk, Noto Sans Arabic, sans-serif";
export const AR = "Noto Sans Arabic, sans-serif";

const ease = Easing.bezier(0.16, 1, 0.3, 1);

/** 0→1 progress starting at `delay` frames, lasting `dur` frames. */
export const useProgress = (delay: number, dur = 18) => {
  const frame = useCurrentFrame();
  return interpolate(frame, [delay, delay + dur], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });
};

/** Fade + rise-in wrapper. `at` is in seconds. */
export const Rise: React.FC<{
  at: number;
  children: React.ReactNode;
  y?: number;
  style?: React.CSSProperties;
  dur?: number;
}> = ({ at, children, y = 40, style, dur = 18 }) => {
  const { fps } = useVideoConfig();
  const p = useProgress(at * fps, dur);
  return (
    <div
      style={{
        opacity: p,
        translate: `0px ${(1 - p) * y}px`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

export const Pop: React.FC<{
  at: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ at, children, style }) => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const p = interpolate(frame, [at * fps, at * fps + 14], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.34, 1.56, 0.64, 1),
  });
  return (
    <div style={{ opacity: Math.min(1, p * 1.5), scale: `${0.6 + 0.4 * p}`, ...style }}>
      {children}
    </div>
  );
};

export const Background: React.FC<{ tint?: string }> = ({ tint = C.blue }) => {
  const frame = useCurrentFrame();
  const x = 50 + Math.sin(frame / 90) * 12;
  const y = 40 + Math.cos(frame / 120) * 10;
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(1200px 800px at ${x}% ${y}%, ${tint}22, transparent 60%),
                     radial-gradient(900px 700px at ${100 - x}% ${100 - y}%, ${C.gold}10, transparent 60%),
                     linear-gradient(180deg, ${C.bg} 0%, ${C.bg2} 100%)`,
      }}
    >
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${C.line} 1px, transparent 1px), linear-gradient(90deg, ${C.line} 1px, transparent 1px)`,
          backgroundSize: "80px 80px",
          opacity: 0.25,
          maskImage: "radial-gradient(circle at 50% 50%, black, transparent 75%)",
        }}
      />
    </AbsoluteFill>
  );
};

export const Kicker: React.FC<{ children: React.ReactNode; color?: string }> = ({
  children,
  color = C.gold,
}) => (
  <div
    style={{
      fontSize: 30,
      letterSpacing: 6,
      textTransform: "uppercase",
      color,
      fontWeight: 700,
      display: "flex",
      alignItems: "center",
      gap: 16,
    }}
  >
    <span style={{ width: 48, height: 4, background: color, borderRadius: 2 }} />
    {children}
  </div>
);

export const Card: React.FC<{
  children: React.ReactNode;
  style?: React.CSSProperties;
  glow?: string;
}> = ({ children, style, glow }) => (
  <div
    style={{
      background: "rgba(255,255,255,0.045)",
      border: `1.5px solid ${glow ? glow + "66" : C.line}`,
      borderRadius: 28,
      padding: 36,
      boxShadow: glow ? `0 0 60px ${glow}22` : "0 20px 60px rgba(0,0,0,0.35)",
      backdropFilter: "blur(6px)",
      ...style,
    }}
  >
    {children}
  </div>
);

export const Scene: React.FC<{
  children: React.ReactNode;
  tint?: string;
  style?: React.CSSProperties;
}> = ({ children, tint, style }) => (
  <AbsoluteFill style={{ fontFamily: FONT, color: C.ink }}>
    <Background tint={tint} />
    <AbsoluteFill style={{ padding: "110px 140px 190px", ...style }}>{children}</AbsoluteFill>
  </AbsoluteFill>
);

/** Counts a number up from 0. */
export const CountUp: React.FC<{
  to: number;
  at: number;
  dur?: number;
  decimals?: number;
  suffix?: string;
  prefix?: string;
}> = ({ to, at, dur = 1.2, decimals = 0, suffix = "", prefix = "" }) => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const v = interpolate(frame, [at * fps, (at + dur) * fps], [0, to], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  return (
    <>
      {prefix}
      {v.toFixed(decimals)}
      {suffix}
    </>
  );
};
