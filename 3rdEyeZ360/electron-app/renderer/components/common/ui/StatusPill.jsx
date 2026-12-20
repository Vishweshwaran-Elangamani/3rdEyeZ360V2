import React from "react";
import "../../../styles/common/SharedUI.css";

export function StatusPill({ label, tone = "neutral", isLive = false, className = "" }) {
  const classes = ["ui-status-pill", `ui-status-pill--${tone}`, className]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={classes}>
      {isLive ? <span className="ui-status-pill__dot" aria-hidden="true" /> : null}
      {label}
    </span>
  );
}

export default StatusPill;
