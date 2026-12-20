import React from "react";
import "../../../styles/common/SharedUI.css";

const TONE_VAR_MAP = {
  accent: "var(--t-accent)",
  success: "var(--t-success)",
  warning: "var(--t-warning)",
  danger: "var(--t-danger)",
  info: "var(--t-info)",
  neutral: "var(--t-text-secondary)",
};

export function RingProgress({
  value = 0,
  total = 1,
  tone = "accent",
  size = 76,
  stroke = 6,
  showPercent = false,
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = total > 0 ? Math.min(1, Math.max(0, Number(value) / Number(total))) : 0;
  const offset = circumference - ratio * circumference;
  const ringColor = TONE_VAR_MAP[tone] || TONE_VAR_MAP.accent;

  return (
    <div className="ui-ring" style={{ "--ring-size": `${size}px`, "--ring-color": ringColor }}>
      <svg width={size} height={size} className="ui-ring__svg" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          className="ui-ring__track"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="ui-ring__bar"
        />
      </svg>
      <div className="ui-ring__label">{showPercent ? `${Math.round(ratio * 100)}%` : value}</div>
    </div>
  );
}

export default RingProgress;
