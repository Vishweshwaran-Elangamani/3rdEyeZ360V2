import React from "react";
import appIcon from "../../../assets/icons/app-icon (2).png";
import { FLOAT_SYMBOLS, VALUE_STRIP } from "./loginUtils";

function FloatSymbolSvg({ type }) {
  switch (type) {
    case "eye":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      );
    case "mic":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
          <rect x="9" y="2" width="6" height="12" rx="3" />
          <path d="M5 10a7 7 0 0 0 14 0" />
          <line x1="12" y1="19" x2="12" y2="22" />
        </svg>
      );
    case "shield":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
    case "chip":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
          <rect x="6" y="6" width="12" height="12" rx="2" />
          <rect x="9" y="9" width="6" height="6" />
          <line x1="9" y1="2" x2="9" y2="6" />
          <line x1="15" y1="2" x2="15" y2="6" />
          <line x1="9" y1="18" x2="9" y2="22" />
          <line x1="15" y1="18" x2="15" y2="22" />
          <line x1="2" y1="9" x2="6" y2="9" />
          <line x1="2" y1="15" x2="6" y2="15" />
          <line x1="18" y1="9" x2="22" y2="9" />
          <line x1="18" y1="15" x2="22" y2="15" />
        </svg>
      );
    case "face":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
          <path d="M3 7V5a2 2 0 0 1 2-2h2" />
          <path d="M17 3h2a2 2 0 0 1 2 2v2" />
          <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
          <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
          <circle cx="9" cy="10" r="1" />
          <circle cx="15" cy="10" r="1" />
          <path d="M9 15c1 1 2 1 3 1s2 0 3-1" />
        </svg>
      );
    case "wave":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
          <line x1="3" y1="12" x2="3" y2="12" />
          <line x1="7" y1="8" x2="7" y2="16" />
          <line x1="11" y1="4" x2="11" y2="20" />
          <line x1="15" y1="8" x2="15" y2="16" />
          <line x1="19" y1="10" x2="19" y2="14" />
        </svg>
      );
    case "lock":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
      );
    default:
      return null;
  }
}

export function LoginBrandingPanel() {
  return (
    <div className="login-branding">
      <div className="login-branding__glow login-branding__glow--top" aria-hidden="true" />
      <div className="login-branding__glow login-branding__glow--bottom" aria-hidden="true" />

      {FLOAT_SYMBOLS.map((sym, index) => (
        <div
          key={index}
          className="login-float-symbol"
          aria-hidden="true"
          style={{
            "--top": sym.top,
            "--left": sym.left,
            "--size": `${sym.size}px`,
            "--duration": `${sym.dur}s`,
            "--pulse-duration": `${sym.dur / 1.5}s`,
            "--delay": `${sym.delay}s`,
          }}
        >
          <FloatSymbolSvg type={sym.type} />
        </div>
      ))}

      <div className="login-branding__content">
        <div className="login-brand">
          <div className="login-brand__badge">
            <img src={appIcon} alt="3rdEyeZ360" draggable="false" className="login-brand__img" />
          </div>
          <span className="login-brand__name">3rdEyeZ360</span>
        </div>

        <div className="login-hero">
          <h1 className="login-hero__heading">
            A new standard for
            <br />
            <span className="login-hero__strong">Intelligent</span> assessments &amp; interviews
          </h1>

          <p className="login-hero__copy">
            3rdEyeZ360 is our AI-powered platform for secure exam proctoring and candidate
            interviews. It brings clarity, fairness, and confidence to every assessment and
            interview we conduct.
          </p>

          <div className="login-values">
            {VALUE_STRIP.map((item, index) => (
              <div key={index} className="login-value">
                <div className="login-value__metric">{item.label}</div>
                <div className="login-value__caption">{item.caption}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="login-branding__footer" />
      </div>
    </div>
  );
}
