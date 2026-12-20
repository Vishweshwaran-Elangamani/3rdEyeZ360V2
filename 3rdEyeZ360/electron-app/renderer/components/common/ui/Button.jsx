import React from "react";
import "../../../styles/common/SharedUI.css";

export function Button({
  children,
  onClick,
  type = "button",
  variant = "ghost",
  size = "md",
  fullWidth = false,
  disabled = false,
  loading = false,
  className = "",
  title,
  ariaLabel,
}) {
  const isGradientVariant = variant !== "ghost";
  const classes = [
    "ui-btn",
    `ui-btn--${variant}`,
    `ui-btn--${size}`,
    fullWidth ? "ui-btn--full" : "",
    isGradientVariant ? "cta-shine" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={classes}
      title={title}
      aria-label={ariaLabel}
    >
      <span className="ui-btn__content">
        {loading ? <span className="ui-btn__spinner" aria-hidden="true" /> : null}
        {children}
      </span>
    </button>
  );
}

export function GhostButton(props) {
  return <Button {...props} variant="ghost" />;
}

export function GradientButton({ tone = "accent", ...props }) {
  return <Button {...props} variant={tone} />;
}

export default Button;
