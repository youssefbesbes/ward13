import React from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { cue } from "./timing";
import { AR, C, Card, CountUp, Kicker, Pop, Rise, Scene, useProgress } from "./ui";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/* ---------- small building blocks ---------- */

const Juror: React.FC<{ color: string; label: string; size?: number; talking?: boolean }> = ({
  color,
  label,
  size = 170,
  talking,
}) => {
  const frame = useCurrentFrame();
  const bob = talking ? Math.sin(frame / 3) * 4 : 0;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
      <div style={{ position: "relative", width: size, height: size }}>
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "50%",
            background: `radial-gradient(circle at 50% 35%, ${color}55, ${color}11 70%)`,
            border: `3px solid ${color}`,
            boxShadow: talking ? `0 0 ${40 + bob * 4}px ${color}88` : "none",
          }}
        />
        {/* head */}
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: size * 0.2,
            width: size * 0.3,
            height: size * 0.3,
            marginLeft: -size * 0.15,
            borderRadius: "50%",
            background: color,
            translate: `0px ${bob}px`,
          }}
        />
        {/* shoulders */}
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: size * 0.55,
            width: size * 0.56,
            height: size * 0.3,
            marginLeft: -size * 0.28,
            borderRadius: `${size * 0.28}px ${size * 0.28}px 12px 12px`,
            background: color,
          }}
        />
      </div>
      <div style={{ fontSize: 30, fontWeight: 600, color: C.ink, textAlign: "center" }}>{label}</div>
    </div>
  );
};

const Wave: React.FC<{ color: string; bars?: number; active?: boolean; height?: number }> = ({
  color,
  bars = 28,
  active = true,
  height = 70,
}) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, height }}>
      {new Array(bars).fill(0).map((_, i) => {
        const h = active
          ? 0.2 + 0.8 * Math.abs(Math.sin(frame / 4 + i * 0.7) * Math.cos(frame / 7 + i * 0.3))
          : 0.12;
        return (
          <div key={i} style={{ width: 7, height: height * h, background: color, borderRadius: 4 }} />
        );
      })}
    </div>
  );
};

const Bubble: React.FC<{ children: React.ReactNode; color?: string; align?: "left" | "right"; style?: React.CSSProperties }> = ({
  children,
  color = C.gold,
  align = "left",
  style,
}) => (
  <div
    style={{
      background: `${color}1f`,
      border: `2px solid ${color}`,
      borderRadius: align === "left" ? "8px 28px 28px 28px" : "28px 8px 28px 28px",
      padding: "22px 30px",
      fontSize: 38,
      lineHeight: 1.3,
      ...style,
    }}
  >
    {children}
  </div>
);

const Logo: React.FC<{ size?: number }> = ({ size = 1 }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 36 * size }}>
    <div
      style={{
        width: 150 * size,
        height: 150 * size,
        borderRadius: 40 * size,
        background: `linear-gradient(135deg, ${C.gold}, #ff7a1a)`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxShadow: `0 0 80px ${C.gold}55`,
      }}
    >
      {/* gavel-ish mark: three jurors */}
      <div style={{ display: "flex", gap: 10 * size, alignItems: "flex-end" }}>
        {[46, 64, 46].map((h, i) => (
          <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5 * size }}>
            <div style={{ width: 20 * size, height: 20 * size, borderRadius: "50%", background: C.bg }} />
            <div style={{ width: 28 * size, height: h * size * 0.6, borderRadius: `${14 * size}px ${14 * size}px 4px 4px`, background: C.bg }} />
          </div>
        ))}
      </div>
    </div>
    <div>
      <div style={{ fontSize: 150 * size, fontWeight: 700, letterSpacing: -4 * size, lineHeight: 1 }}>
        Difa<span style={{ color: C.gold }}>3</span>
      </div>
      <div style={{ fontSize: 54 * size, color: C.dim, marginTop: 8 * size, display: "flex", gap: 18 * size, alignItems: "baseline" }}>
        <span dir="rtl" lang="ar" style={{ fontFamily: AR, unicodeBidi: "isolate" }}>دفاع</span>
        <span>· AI jury</span>
      </div>
    </div>
  </div>
);

/* ---------- scenes ---------- */

export const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const secsLeft = Math.max(0, 15 * 60 - Math.floor((frame / fps) * 37));
  const mm = String(Math.floor(secsLeft / 60)).padStart(2, "0");
  const ss = String(secsLeft % 60).padStart(2, "0");
  const q = useProgress(cue("hook", 1) * fps, 14);
  return (
    <Scene tint={C.red} style={{ alignItems: "center", justifyContent: "center" }}>
      <Rise at={0.1}>
        <div
          style={{
            fontSize: 190,
            fontWeight: 700,
            fontVariantNumeric: "tabular-nums",
            color: C.red,
            textShadow: `0 0 60px ${C.red}66`,
            letterSpacing: 4,
          }}
        >
          {mm}:{ss}
        </div>
      </Rise>
      <div style={{ display: "flex", gap: 90, marginTop: 30 }}>
        {[C.blue, C.gold, C.teal].map((c, i) => (
          <Pop key={i} at={0.8 + i * 0.25}>
            <Juror color={c} label={["Jury 1", "President", "Jury 3"][i]} size={150} />
          </Pop>
        ))}
      </div>
      <div
        style={{
          marginTop: 50,
          opacity: q,
          scale: `${0.9 + 0.1 * q}`,
        }}
      >
        <Bubble color={C.red}>“And why didn’t you test your model on real data?”</Bubble>
      </div>
      <Rise at={cue("hook", 2)} style={{ position: "absolute", top: 90, left: 140 }}>
        <Kicker color={C.dim}>PFE defense · Tunisia</Kicker>
      </Rise>
    </Scene>
  );
};

export const Problem: React.FC = () => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const steps = ["PFE defense", "Job interview", "Pitch", "Every career"];
  const lineP = interpolate(frame, [cue("problem", 3) * fps, (cue("problem", 3) + 2.5) * fps], [0, 1], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });
  return (
    <Scene tint={C.blue}>
      <Rise at={0.2}>
        <Kicker>The problem</Kicker>
      </Rise>
      <div style={{ display: "flex", gap: 40, marginTop: 50, alignItems: "stretch" }}>
        <Rise at={cue("problem", 0)} style={{ flex: 1 }}>
          <Card style={{ height: "100%" }}>
            <div style={{ fontSize: 34, color: C.dim }}>Universities teach</div>
            <div style={{ fontSize: 76, fontWeight: 700, marginTop: 10 }}>the content ✓</div>
          </Card>
        </Rise>
        <Rise at={cue("problem", 1)} style={{ flex: 1.4 }}>
          <Card glow={C.gold} style={{ height: "100%" }}>
            <div style={{ fontSize: 34, color: C.dim }}>Nobody trains the skill</div>
            <div style={{ fontSize: 60, fontWeight: 700, marginTop: 10, lineHeight: 1.15 }}>
              Explaining <span style={{ color: C.gold }}>your own work</span>, under pressure, to experts
              hunting its <span style={{ color: C.red }}>weak points</span>
            </div>
          </Card>
        </Rise>
      </div>
      <div style={{ position: "relative", marginTop: 90, height: 120 }}>
        <div
          style={{
            position: "absolute",
            top: 28,
            left: 30,
            height: 6,
            width: `calc(${lineP * 100}% - 60px)`,
            background: `linear-gradient(90deg, ${C.gold}, ${C.teal})`,
            borderRadius: 3,
          }}
        />
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          {steps.map((s, i) => (
            <Pop key={s} at={cue("problem", 3) + i * 0.6}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
                <div
                  style={{
                    width: 62,
                    height: 62,
                    borderRadius: "50%",
                    background: i === 0 ? C.gold : C.bg2,
                    border: `4px solid ${i === 0 ? C.gold : C.teal}`,
                  }}
                />
                <div style={{ fontSize: 40, fontWeight: 600 }}>{s}</div>
              </div>
            </Pop>
          ))}
        </div>
      </div>
    </Scene>
  );
};

export const Gap: React.FC = () => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const items = [
    { icon: "🪞", t: "A mirror", s: "no questions" },
    { icon: "🧑‍🤝‍🧑", t: "A friend", s: "outside the field" },
    { icon: "💬", t: "A generic chatbot", s: "never read your report" },
  ];
  return (
    <Scene tint={C.red}>
      <Rise at={0.2}>
        <Kicker color={C.red}>How students prepare today</Kicker>
      </Rise>
      <div style={{ display: "flex", gap: 40, marginTop: 70 }}>
        {items.map((it, i) => {
          const at = i < 2 ? cue("gap", 0) + 0.3 + i * 1.2 : cue("gap", 1) + 0.2;
          const strike = interpolate(frame, [(at + 0.9) * fps, (at + 1.3) * fps], [0, 1], clamp);
          return (
            <Rise key={i} at={at} style={{ flex: 1 }}>
              <Card style={{ position: "relative", textAlign: "center", padding: "50px 30px" }}>
                <div style={{ fontSize: 120 }}>{it.icon}</div>
                <div style={{ fontSize: 50, fontWeight: 700, marginTop: 20 }}>{it.t}</div>
                <div style={{ fontSize: 34, color: C.dim, marginTop: 10 }}>{it.s}</div>
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  style={{ position: "absolute", inset: 30, width: "calc(100% - 60px)", height: "calc(100% - 60px)" }}
                >
                  <line x1="5" y1="5" x2={5 + 90 * strike} y2={5 + 90 * strike} stroke={C.red} strokeWidth="2.2" strokeLinecap="round" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 10 }} />
                </svg>
              </Card>
            </Rise>
          );
        })}
      </div>
      <Rise at={cue("gap", 1) + 1.6}>
        <div style={{ fontSize: 56, fontWeight: 700, marginTop: 70, textAlign: "center" }}>
          None of them <span style={{ color: C.gold }}>thinks like a jury.</span>
        </div>
      </Rise>
    </Scene>
  );
};

export const Solution: React.FC = () => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const glow = interpolate(frame, [0, 2 * fps], [0, 1], clamp);
  return (
    <Scene tint={C.gold} style={{ alignItems: "center", justifyContent: "center" }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(700px 500px at 50% 45%, ${C.gold}${Math.round(glow * 40)
            .toString(16)
            .padStart(2, "0")}, transparent 70%)`,
        }}
      />
      <Pop at={0.2}>
        <Logo />
      </Pop>
      <Rise at={1.6}>
        <div style={{ fontSize: 64, fontWeight: 600, marginTop: 70, textAlign: "center" }}>
          An AI jury that trains you, <span style={{ color: C.gold }}>before the real one.</span>
        </div>
      </Rise>
    </Scene>
  );
};

const FeatureHeader: React.FC<{ n: number; title: string; ai: string }> = ({ n, title, ai }) => (
  <Rise at={0.15}>
    <div style={{ display: "flex", alignItems: "center", gap: 30 }}>
      <div
        style={{
          width: 96,
          height: 96,
          borderRadius: 26,
          background: C.gold,
          color: C.bg,
          fontSize: 60,
          fontWeight: 700,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {n}
      </div>
      <div>
        <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1 }}>{title}</div>
        <div style={{ fontSize: 32, color: C.teal, marginTop: 10, letterSpacing: 2 }}>AI · {ai}</div>
      </div>
    </div>
  </Rise>
);

export const F1: React.FC = () => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const scan = interpolate(frame, [cue("f1", 1) * fps, (cue("f1", 2) + 0.5) * fps], [0, 1], clamp);
  const flags = [
    { y: 0.22, t: "Method: why this dataset?" },
    { y: 0.5, t: "Choice: why not a simpler model?" },
    { y: 0.78, t: "Limit: no real-world testing" },
  ];
  return (
    <Scene tint={C.blue}>
      <FeatureHeader n={1} title="Reads your report" ai="LLM + retrieval (RAG)" />
      <div style={{ display: "flex", gap: 70, marginTop: 60, alignItems: "center" }}>
        <Rise at={cue("f1", 0) + 0.4}>
          <div
            style={{
              position: "relative",
              width: 520,
              height: 560,
              background: "#f4f1ea",
              borderRadius: 18,
              padding: 40,
              boxShadow: "0 30px 80px rgba(0,0,0,0.5)",
              overflow: "hidden",
            }}
          >
            <div style={{ fontSize: 30, fontWeight: 700, color: C.bg }}>Rapport de PFE</div>
            <div style={{ fontSize: 22, color: "#555", marginBottom: 20 }}>Chapitre 1 · 2 · 3 · 4</div>
            {new Array(15).fill(0).map((_, i) => (
              <div
                key={i}
                style={{
                  height: 12,
                  borderRadius: 6,
                  background: "#c9c4b8",
                  width: `${60 + ((i * 37) % 40)}%`,
                  marginBottom: 18,
                }}
              />
            ))}
            {flags.map((f, i) =>
              scan > f.y ? (
                <div
                  key={i}
                  style={{
                    position: "absolute",
                    left: 30,
                    right: 30,
                    top: 90 + f.y * 400,
                    height: 34,
                    background: `${C.red}44`,
                    border: `2px solid ${C.red}`,
                    borderRadius: 8,
                  }}
                />
              ) : null,
            )}
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: 80 + scan * 460,
                height: 6,
                background: C.teal,
                boxShadow: `0 0 30px ${C.teal}`,
                opacity: scan > 0 && scan < 1 ? 1 : 0,
              }}
            />
          </div>
        </Rise>
        <div style={{ display: "flex", flexDirection: "column", gap: 28, flex: 1 }}>
          {flags.map((f, i) => (
            <div key={i} style={{ opacity: scan > f.y ? 1 : 0, translate: scan > f.y ? "0px 0px" : "40px 0px" }}>
              <Card glow={C.red} style={{ padding: "26px 34px", display: "flex", alignItems: "center", gap: 24 }}>
                <div style={{ fontSize: 44, color: C.red }}>⚑</div>
                <div style={{ fontSize: 40, fontWeight: 600 }}>{f.t}</div>
              </Card>
            </div>
          ))}
        </div>
      </div>
    </Scene>
  );
};

export const F2: React.FC = () => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const t = frame / fps;
  const speaker = t < cue("f2", 1) ? -1 : Math.floor((t - cue("f2", 1)) / 1.6) % 3;
  const jurors = [
    { c: C.blue, l: "Technical expert", q: "“Why did accuracy drop on the test set?”" },
    { c: C.gold, l: "Methodologist", q: "“How did you choose your sample?”" },
    { c: C.teal, l: "Industry pro", q: "“Would a company really use this?”" },
  ];
  return (
    <Scene tint={C.gold}>
      <FeatureHeader n={2} title="Three AI jurors question you" ai="LLM personas + voice" />
      <div style={{ display: "flex", justifyContent: "space-around", marginTop: 60 }}>
        {jurors.map((j, i) => (
          <Pop key={i} at={cue("f2", 0) + 0.6 + i * 0.7}>
            <Juror color={j.c} label={j.l} talking={speaker === i} size={180} />
          </Pop>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "center", marginTop: 50, height: 120 }}>
        {speaker >= 0 ? (
          <Bubble color={jurors[speaker].c} style={{ fontSize: 42 }}>
            {jurors[speaker].q}
          </Bubble>
        ) : null}
      </div>
      <Rise at={cue("f2", 2)}>
        <div style={{ display: "flex", alignItems: "center", gap: 30, justifyContent: "center", marginTop: 30 }}>
          <div style={{ fontSize: 34, color: C.dim }}>Follow-up on your weak answer</div>
          <Wave color={C.gold} />
        </div>
      </Rise>
    </Scene>
  );
};

const Meter: React.FC<{ label: string; v: number; at: number; color: string; note: string }> = ({
  label,
  v,
  at,
  color,
  note,
}) => {
  const { fps } = useVideoConfig();
  const p = useProgress(at * fps, 24);
  return (
    <div style={{ marginBottom: 26 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 36, marginBottom: 10 }}>
        <span style={{ fontWeight: 600 }}>{label}</span>
        <span style={{ color }}>{note}</span>
      </div>
      <div style={{ height: 18, background: "rgba(255,255,255,0.08)", borderRadius: 9 }}>
        <div style={{ height: "100%", width: `${v * p * 100}%`, background: color, borderRadius: 9 }} />
      </div>
    </div>
  );
};

export const F3: React.FC = () => {
  return (
    <Scene tint={C.teal}>
      <FeatureHeader n={3} title="Feedback on what matters" ai="LLM rubric scoring + speech analysis" />
      <div style={{ display: "flex", gap: 40, marginTop: 50 }}>
        <Rise at={cue("f3", 0) + 0.3} style={{ flex: 1.2 }}>
          <Card glow={C.teal}>
            <div style={{ fontSize: 30, color: C.teal, letterSpacing: 3, marginBottom: 24 }}>SUBSTANCE</div>
            <Meter label="Correct" v={0.82} at={cue("f3", 1)} color={C.teal} note="strong" />
            <Meter label="Structured" v={0.64} at={cue("f3", 1) + 0.5} color={C.gold} note="ok" />
            <Meter label="Admitted the limit" v={0.3} at={cue("f3", 1) + 1} color={C.red} note="dodged it" />
          </Card>
        </Rise>
        <Rise at={cue("f3", 2)} style={{ flex: 1 }}>
          <Card>
            <div style={{ fontSize: 30, color: C.dim, letterSpacing: 3, marginBottom: 24 }}>DELIVERY</div>
            <div style={{ fontSize: 40, lineHeight: 1.7 }}>
              Filler words <b style={{ color: C.gold }}><CountUp to={14} at={cue("f3", 2)} /></b>
              <br />
              Pace <b style={{ color: C.teal }}><CountUp to={138} at={cue("f3", 2) + 0.3} /> wpm</b>
              <br />
              Clarity <b style={{ color: C.teal }}>good</b>
            </div>
          </Card>
        </Rise>
      </div>
      <div style={{ display: "flex", gap: 24, marginTop: 36, justifyContent: "center" }}>
        {["Français", "English", "تونسي"].map((l, i) => (
          <Pop key={l} at={cue("f3", 3) + i * 0.25}>
            <div
              style={{
                fontSize: 38,
                padding: "12px 34px",
                borderRadius: 40,
                border: `2px solid ${C.gold}`,
                fontFamily: i === 2 ? AR : undefined,
              }}
            >
              <span dir={i === 2 ? "rtl" : "ltr"} lang={i === 2 ? "ar" : "en"} style={{ unicodeBidi: "isolate" }}>{l}</span>
            </div>
          </Pop>
        ))}
      </div>
    </Scene>
  );
};

export const F4: React.FC = () => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const vals = [38, 51, 60, 72, 86];
  const p = interpolate(frame, [cue("f4", 1) * fps, (cue("f4", 1) + 3) * fps], [0, 1], clamp);
  const W = 1000;
  const H = 360;
  const pts = vals.map((v, i) => [60 + (i * (W - 120)) / (vals.length - 1), H - (v / 100) * H] as const);
  const shown = Math.max(1, p * (vals.length - 1) + 1);
  return (
    <Scene tint={C.teal}>
      <FeatureHeader n={4} title="Train again, until you’re ready" ai="learner model (knowledge tracing)" />
      <div style={{ display: "flex", gap: 50, marginTop: 50, alignItems: "flex-end" }}>
        <Rise at={cue("f4", 0) + 0.4}>
          <svg width={W} height={H + 60}>
            <line x1={40} y1={H - 0.8 * H} x2={W} y2={H - 0.8 * H} stroke={C.teal} strokeDasharray="10 10" strokeWidth={3} opacity={0.6} />
            <text x={W - 10} y={H - 0.8 * H - 14} fill={C.teal} fontSize={28} textAnchor="end" fontFamily="Space Grotesk">
              ready
            </text>
            <polyline
              points={pts
                .filter((_, i) => i < shown)
                .map((q) => q.join(","))
                .join(" ")}
              fill="none"
              stroke={C.gold}
              strokeWidth={8}
              strokeLinejoin="round"
            />
            {pts.map((q, i) =>
              i < shown ? (
                <g key={i}>
                  <circle cx={q[0]} cy={q[1]} r={16} fill={C.gold} />
                  <text x={q[0]} y={H + 50} fill={C.dim} fontSize={28} textAnchor="middle" fontFamily="Space Grotesk">
                    Session {i + 1}
                  </text>
                </g>
              ) : null,
            )}
          </svg>
        </Rise>
        <Rise at={cue("f4", 1) + 0.5} style={{ flex: 1 }}>
          <Card>
            <div style={{ fontSize: 28, color: C.dim, letterSpacing: 3, marginBottom: 16 }}>NEXT SESSION FOCUS</div>
            <div style={{ fontSize: 38, lineHeight: 1.6 }}>
              <span style={{ color: C.red }}>●</span> Defending limits
              <br />
              <span style={{ color: C.gold }}>●</span> Short, structured answers
            </div>
          </Card>
        </Rise>
      </div>
    </Scene>
  );
};

const Node: React.FC<{ at: number; title: string; sub: string; color: string; style?: React.CSSProperties }> = ({
  at,
  title,
  sub,
  color,
  style,
}) => (
  <Pop at={at} style={{ position: "absolute", ...style }}>
    <div
      style={{
        width: 360,
        background: "rgba(255,255,255,0.05)",
        border: `2.5px solid ${color}`,
        borderRadius: 24,
        padding: "22px 26px",
        boxShadow: `0 0 40px ${color}33`,
      }}
    >
      <div style={{ fontSize: 36, fontWeight: 700 }}>{title}</div>
      <div style={{ fontSize: 26, color: C.dim, marginTop: 6 }}>{sub}</div>
    </div>
  </Pop>
);

export const AI: React.FC = () => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const dash = (at: number) => interpolate(frame, [at * fps, (at + 0.6) * fps], [1, 0], clamp);
  const a = (i: number) => cue("ai", i);
  const arrows: [number, number, number, number, number][] = [
    [380, 170, 520, 170, a(0) + 0.6],
    [880, 170, 1020, 170, a(1)],
    [1200, 240, 1200, 330, a(1) + 0.5],
    [1020, 410, 880, 410, a(2) + 0.4],
    [520, 410, 380, 410, a(2) + 1],
  ];
  return (
    <Scene tint={C.blue} style={{ padding: "90px 100px 190px" }}>
      <Rise at={0.1}>
        <Kicker>How the AI works</Kicker>
      </Rise>
      <div style={{ position: "relative", height: 560, marginTop: 30 }}>
        <svg width={1720} height={560} style={{ position: "absolute", inset: 0 }}>
          {arrows.map(([x1, y1, x2, y2, at], i) => (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={C.gold}
              strokeWidth={5}
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset={dash(at)}
              markerEnd="url(#arr)"
            />
          ))}
          <defs>
            <marker id="arr" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" fill={C.gold} />
            </marker>
          </defs>
        </svg>
        <Node at={a(0)} title="🎤 Speech-to-text" sub="your answers, FR / EN" color={C.blue} style={{ left: 20, top: 100 }} />
        <Node at={a(0) + 0.8} title="📄 Retrieval (RAG)" sub="over your own report" color={C.blue} style={{ left: 520, top: 100 }} />
        <Node at={a(1) + 0.2} title="🧑‍⚖️ LLM jurors" sub="3 personas + field question banks" color={C.gold} style={{ left: 1020, top: 100 }} />
        <Node at={a(2)} title="📊 Rubric scoring" sub="built with Tunisian professors" color={C.teal} style={{ left: 1020, top: 340 }} />
        <Node at={a(2) + 0.6} title="🧠 Learner model" sub="tracks weak skills" color={C.teal} style={{ left: 520, top: 340 }} />
        <Node at={a(2) + 1.2} title="🔊 Feedback" sub="text + voice, FR / EN / Darija" color={C.teal} style={{ left: 20, top: 340 }} />
      </div>
      <Rise at={a(3)}>
        <div style={{ display: "flex", gap: 30, justifyContent: "center", marginTop: -10 }}>
          {["🔒 Private by design", "🚫 No emotion scoring"].map((s) => (
            <div key={s} style={{ fontSize: 38, padding: "14px 34px", borderRadius: 40, background: `${C.teal}22`, border: `2px solid ${C.teal}` }}>
              {s}
            </div>
          ))}
        </div>
      </Rise>
    </Scene>
  );
};

export const Impact: React.FC = () => {
  const steps = [
    { t: "PFE defenses", s: "start here", c: C.gold },
    { t: "Job interviews", s: "next", c: C.blue },
    { t: "Pitches", s: "then", c: C.teal },
  ];
  return (
    <Scene tint={C.gold}>
      <Rise at={0.1}>
        <Kicker>Roadmap & impact</Kicker>
      </Rise>
      <div style={{ display: "flex", gap: 30, marginTop: 60, alignItems: "center" }}>
        {steps.map((s, i) => (
          <React.Fragment key={s.t}>
            <Pop at={cue("impact", 0) + i * 0.8} style={{ flex: 1 }}>
              <Card glow={s.c} style={{ textAlign: "center" }}>
                <div style={{ fontSize: 28, color: s.c, letterSpacing: 3, textTransform: "uppercase" }}>{s.s}</div>
                <div style={{ fontSize: 52, fontWeight: 700, marginTop: 10 }}>{s.t}</div>
              </Card>
            </Pop>
            {i < 2 ? <div style={{ fontSize: 60, color: C.dim }}>→</div> : null}
          </React.Fragment>
        ))}
      </div>
      <Rise at={cue("impact", 0) + 2.6}>
        <div style={{ fontSize: 40, color: C.dim, textAlign: "center", marginTop: 40 }}>
          through university career centers
        </div>
      </Rise>
      <Rise at={cue("impact", 1)}>
        <Card style={{ marginTop: 40, display: "flex", justifyContent: "center", gap: 60, alignItems: "center" }}>
          <div style={{ fontSize: 40, color: C.dim }}>We measure</div>
          <div style={{ fontSize: 48, fontWeight: 700 }}>
            Jury score <span style={{ color: C.gold }}>+</span> confidence
          </div>
          <div style={{ fontSize: 40, color: C.teal }}>before → after</div>
        </Card>
      </Rise>
    </Scene>
  );
};

export const Close: React.FC = () => {
  return (
    <Scene tint={C.gold} style={{ alignItems: "center", justifyContent: "center" }}>
      <Rise at={0.2}>
        <div style={{ fontSize: 58, color: C.dim, textAlign: "center" }}>
          Every student will one day defend their work.
        </div>
      </Rise>
      <Rise at={cue("close", 1)}>
        <div style={{ fontSize: 70, fontWeight: 700, textAlign: "center", marginTop: 20 }}>
          Make sure it’s <span style={{ color: C.gold }}>not the first time.</span>
        </div>
      </Rise>
      <Pop at={cue("close", 2)} style={{ marginTop: 80 }}>
        <Logo size={0.8} />
      </Pop>
      <Rise at={cue("close", 2) + 1.5}>
        <div style={{ fontSize: 32, color: C.dim, marginTop: 60, letterSpacing: 2 }}>
          Super Intelligence for Education & Future Skills · Hackathon 2027
        </div>
      </Rise>
    </Scene>
  );
};
