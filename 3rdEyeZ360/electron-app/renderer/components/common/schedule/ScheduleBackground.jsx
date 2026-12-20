import React from "react";
import "../../../styles/common/SchedulePickers.css";

const ICON_TILES = [
  { type: "laptop", top: "7%", left: "2%", size: 84, dur: 26, delay: 0, rotate: -6 },
  { type: "eye", top: "30%", left: "6%", size: 66, dur: 24, delay: 4, rotate: -4 },
  { type: "wifi", top: "55%", left: "2%", size: 72, dur: 26, delay: 5, rotate: 0 },
  { type: "monitor", bottom: "8%", left: "6%", size: 80, dur: 30, delay: 1, rotate: -10 },
  { type: "lock", top: "82%", left: "1%", size: 60, dur: 26, delay: 3, rotate: 8 },
  { type: "mic", top: "7%", right: "2%", size: 74, dur: 28, delay: 1, rotate: 8 },
  { type: "shield", top: "28%", right: "5%", size: 78, dur: 30, delay: 2, rotate: 12 },
  { type: "battery", top: "52%", right: "2%", size: 78, dur: 24, delay: 6, rotate: 6 },
  { type: "clock", bottom: "9%", right: "5%", size: 68, dur: 22, delay: 3, rotate: 0 },
  { type: "user", top: "80%", right: "2%", size: 62, dur: 30, delay: 5, rotate: -6 },
];

const BUBBLES = [
  { top: "14%", left: "20%", size: 20, dur: 14, delay: 0 },
  { top: "20%", left: "70%", size: 14, dur: 12, delay: 2 },
  { top: "34%", left: "10%", size: 26, dur: 16, delay: 4 },
  { top: "36%", left: "52%", size: 16, dur: 13, delay: 1 },
  { top: "40%", left: "86%", size: 22, dur: 15, delay: 3 },
  { top: "56%", left: "32%", size: 15, dur: 12, delay: 5 },
  { top: "60%", left: "72%", size: 24, dur: 18, delay: 2 },
  { top: "72%", left: "16%", size: 18, dur: 14, delay: 6 },
  { top: "70%", left: "60%", size: 12, dur: 11, delay: 1 },
  { top: "82%", left: "80%", size: 24, dur: 17, delay: 3 },
  { top: "86%", left: "40%", size: 18, dur: 13, delay: 5 },
  { top: "24%", left: "90%", size: 14, dur: 12, delay: 4 },
  { top: "50%", left: "46%", size: 12, dur: 11, delay: 3 },
];

export function ProctoringIcon({ type, stroke = "currentColor", size }) {
  const s = size * 0.5;
  const common = {
    width: s,
    height: s,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke,
    strokeWidth: 1.6,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };

  switch (type) {
    case "laptop":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <line x1="2" y1="20" x2="22" y2="20" />
        </svg>
      );
    case "browser":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <line x1="3" y1="9" x2="21" y2="9" />
          <circle cx="6" cy="6.5" r="0.6" fill={stroke} />
          <circle cx="8.5" cy="6.5" r="0.6" fill={stroke} />
          <circle cx="11" cy="6.5" r="0.6" fill={stroke} />
        </svg>
      );
    case "mic":
      return (
        <svg {...common}>
          <rect x="9" y="2" width="6" height="12" rx="3" />
          <path d="M5 10a7 7 0 0 0 14 0" />
          <line x1="12" y1="19" x2="12" y2="22" />
          <line x1="8" y1="22" x2="16" y2="22" />
        </svg>
      );
    case "camera":
      return (
        <svg {...common}>
          <path d="M23 7l-7 5 7 5V7z" />
          <rect x="1" y="5" width="15" height="14" rx="2" />
        </svg>
      );
    case "battery":
      return (
        <svg {...common}>
          <rect x="2" y="7" width="18" height="10" rx="2" />
          <line x1="22" y1="11" x2="22" y2="13" />
          <rect x="4" y="9" width="8" height="6" fill={stroke} opacity="0.6" />
        </svg>
      );
    case "wifi":
      return (
        <svg {...common}>
          <path d="M5 12a10 10 0 0 1 14 0" />
          <path d="M8.5 15.5a5 5 0 0 1 7 0" />
          <line x1="12" y1="19" x2="12.01" y2="19" />
        </svg>
      );
    case "shield":
      return (
        <svg {...common}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      );
    case "eye":
      return (
        <svg {...common}>
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      );
    case "lock":
      return (
        <svg {...common}>
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
      );
    case "clock":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      );
    case "monitor":
      return (
        <svg {...common}>
          <rect x="2" y="3" width="20" height="14" rx="2" />
          <line x1="8" y1="21" x2="16" y2="21" />
          <line x1="12" y1="17" x2="12" y2="21" />
        </svg>
      );
    case "user":
      return (
        <svg {...common}>
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
    default:
      return null;
  }
}

export function AnimatedBackground() {
  return (
    <div aria-hidden="true" className="spick-bg">
      <div className="spick-bg__blob spick-bg__blob--primary" />
      <div className="spick-bg__blob spick-bg__blob--secondary" />
      <div className="spick-bg__blob spick-bg__blob--tertiary" />

      {BUBBLES.map((bubble, idx) => (
        <div
          key={`b-${idx}`}
          className="spick-bg__bubble"
          style={{
            "--bubble-top": bubble.top,
            "--bubble-left": bubble.left,
            "--bubble-size": `${bubble.size}px`,
            "--bubble-dur": `${bubble.dur}s`,
            "--bubble-delay": `${bubble.delay}s`,
            "--bubble-glint": `${bubble.size * 0.28}px`,
          }}
        >
          <span className="spick-bg__glint" />
        </div>
      ))}

      {ICON_TILES.map((item, idx) => (
        <div
          key={`icon-${idx}`}
          className="spick-bg__tile"
          style={{
            "--tile-top": item.top || "auto",
            "--tile-bottom": item.bottom || "auto",
            "--tile-left": item.left || "auto",
            "--tile-right": item.right || "auto",
            "--tile-size": `${item.size}px`,
            "--tile-dur": `${item.dur}s`,
            "--tile-delay": `${item.delay}s`,
            "--tile-rotate": `${item.rotate}deg`,
          }}
        >
          <ProctoringIcon type={item.type} size={item.size * 2} />
        </div>
      ))}
    </div>
  );
}
