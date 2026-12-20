import React, { useMemo } from "react";
import { THEMES } from "../../../utils/theme";
import "../../../styles/candidate/ExamTimerPill.css";

const PILL_WIDTH = 130;
const PILL_HEIGHT = 160;
const PILL_RADIUS = 34;
const TICK_COUNT = 60;
const TICK_INSET = 6;
const TICK_LENGTH = 9;

function computeTickAtDistance(distance, w, h, r, straightTop, straightSide, arcLen) {
  let d = distance;

  if (d < straightTop) {
    return { x: r + d, y: 0, nx: 0, ny: 1 };
  }
  d -= straightTop;

  if (d < arcLen) {
    const a = -Math.PI / 2 + (d / arcLen) * (Math.PI / 2);
    return {
      x: w - r + r * Math.cos(a),
      y: r + r * Math.sin(a),
      nx: -Math.cos(a),
      ny: -Math.sin(a),
    };
  }
  d -= arcLen;

  if (d < straightSide) {
    return { x: w, y: r + d, nx: -1, ny: 0 };
  }
  d -= straightSide;

  if (d < arcLen) {
    const a = (d / arcLen) * (Math.PI / 2);
    return {
      x: w - r + r * Math.cos(a),
      y: h - r + r * Math.sin(a),
      nx: -Math.cos(a),
      ny: -Math.sin(a),
    };
  }
  d -= arcLen;

  if (d < straightTop) {
    return { x: w - r - d, y: h, nx: 0, ny: -1 };
  }
  d -= straightTop;

  if (d < arcLen) {
    const a = Math.PI / 2 + (d / arcLen) * (Math.PI / 2);
    return {
      x: r + r * Math.cos(a),
      y: h - r + r * Math.sin(a),
      nx: -Math.cos(a),
      ny: -Math.sin(a),
    };
  }
  d -= arcLen;

  if (d < straightSide) {
    return { x: 0, y: h - r - d, nx: 1, ny: 0 };
  }
  d -= straightSide;

  const a = Math.PI + (d / arcLen) * (Math.PI / 2);
  return {
    x: r + r * Math.cos(a),
    y: r + r * Math.sin(a),
    nx: -Math.cos(a),
    ny: -Math.sin(a),
  };
}

function computeTicks(w, h, r, n) {
  const straightTop = w - 2 * r;
  const straightSide = h - 2 * r;
  const arcLen = (Math.PI * r) / 2;
  const perimeter = 2 * straightTop + 2 * straightSide + 4 * arcLen;
  const ticks = [];

  for (let i = 0; i < n; i += 1) {
    ticks.push(
      computeTickAtDistance((i / n) * perimeter, w, h, r, straightTop, straightSide, arcLen),
    );
  }
  return ticks;
}

export default function TimerPill({ remainingMs, totalMs, theme }) {
  const t = THEMES[theme] || THEMES.dark;
  const ticks = useMemo(() => computeTicks(PILL_WIDTH, PILL_HEIGHT, PILL_RADIUS, TICK_COUNT), []);

  const total = Math.max(1, totalMs || 0);
  const remaining = Math.max(0, remainingMs || 0);
  const pctRemaining = Math.min(1, remaining / total);
  const pctElapsed = 1 - pctRemaining;

  const remainingTicks =
    totalMs > 0
      ? Math.max(0, Math.min(TICK_COUNT, Math.ceil(pctRemaining * TICK_COUNT)))
      : TICK_COUNT;
  const consumed = TICK_COUNT - remainingTicks;

  const liveColor =
    pctElapsed < 0.6 ? t.timerGreen : pctElapsed < 0.9 ? t.timerYellow : t.timerRed;

  const totalSecs = Math.max(0, Math.floor(remaining / 1000));
  const h = Math.floor(totalSecs / 3600);
  const m = Math.floor((totalSecs % 3600) / 60);
  const s = totalSecs % 60;

  const mainText = totalMs > 0 ? `${h}:${String(m).padStart(2, "0")}` : "—:—";
  const secText = totalMs > 0 ? String(s).padStart(2, "0") : "—";

  return (
    <div
      className="exam-timer"
      aria-label="Remaining time"
      title={`${h} hours ${m} minutes ${s} seconds remaining`}
    >
      <svg
        width={PILL_WIDTH}
        height={PILL_HEIGHT}
        viewBox={`0 0 ${PILL_WIDTH} ${PILL_HEIGHT}`}
        className="exam-timer__svg"
      >
        <rect
          x={0.5}
          y={0.5}
          width={PILL_WIDTH - 1}
          height={PILL_HEIGHT - 1}
          rx={PILL_RADIUS}
          ry={PILL_RADIUS}
          fill={t.timerPillBg}
          stroke={t.timerPillBorder}
          strokeWidth={1}
          className="exam-timer__frame"
        />

        {ticks.map((tk, index) => {
          const isRemaining = index >= consumed;
          const stroke = isRemaining ? liveColor : t.timerConsumed;
          const opacity = isRemaining ? 0.95 : 1;
          const sx = tk.x + tk.nx * TICK_INSET;
          const sy = tk.y + tk.ny * TICK_INSET;
          const ex = tk.x + tk.nx * (TICK_INSET + TICK_LENGTH);
          const ey = tk.y + tk.ny * (TICK_INSET + TICK_LENGTH);
          return (
            <line
              key={index}
              x1={sx}
              y1={sy}
              x2={ex}
              y2={ey}
              stroke={stroke}
              strokeWidth={1.8}
              strokeLinecap="round"
              opacity={opacity}
              className="exam-timer__tick"
            />
          );
        })}
      </svg>

      <div className="exam-timer__readout">
        <div className="exam-timer__main-wrap">
          <span className="exam-timer__main">{mainText}</span>
        </div>
        <span className="exam-timer__seconds">{secText}s</span>
      </div>
    </div>
  );
}
