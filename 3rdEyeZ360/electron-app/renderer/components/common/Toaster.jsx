import React from "react";
import "../../styles/common/Toaster.css";

const LEVEL_ICONS = {
  info: "💡",
  warning: "⚠️",
  error: "🚨",
  success: "✅",
};

export default function Toaster({ toasts, onRemove }) {
  return (
    <div className="toaster">
      {toasts.map((toast) => {
        const level = LEVEL_ICONS[toast.level] ? toast.level : "info";
        return (
          <div key={toast.id} className={`toaster__item toaster__item--${level}`}>
            <span className="toaster__icon" aria-hidden="true">
              {LEVEL_ICONS[level]}
            </span>
            <span className="toaster__message">{toast.message}</span>
            <button
              type="button"
              onClick={() => onRemove(toast.id)}
              aria-label="Dismiss notification"
              className="toaster__close"
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}
