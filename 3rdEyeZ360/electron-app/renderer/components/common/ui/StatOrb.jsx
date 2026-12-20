import React from "react";
import { RingProgress } from "./RingProgress";
import "../../../styles/common/SharedUI.css";

export function StatOrb({ label, value = 0, total = 1, subtitle, tone = "accent", icon = null }) {
  const computedSubtitle = subtitle ?? (total > 0 ? `${value} of ${total}` : "No data");

  return (
    <div className={`ui-stat-orb ui-stat-orb--${tone}`}>
      <div className="ui-stat-orb__glow" aria-hidden="true" />
      <RingProgress value={value} total={total} tone={tone} />
      <div className="ui-stat-orb__body">
        <div className="ui-stat-orb__title">
          {icon ? <span className="ui-stat-orb__icon">{icon}</span> : null}
          {label}
        </div>
        <div className="ui-stat-orb__subtitle">{computedSubtitle}</div>
      </div>
    </div>
  );
}

export default StatOrb;
