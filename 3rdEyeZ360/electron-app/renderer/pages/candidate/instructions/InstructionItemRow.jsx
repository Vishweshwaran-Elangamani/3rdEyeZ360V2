import React from "react";
import { CheckIcon } from "./InstructionsChrome";

export function InstructionItemRow({
  instruction,
  index,
  isChecked,
  checkboxVisible,
  isCurrent,
  canSelect,
  waitingForDelay,
  remainingSeconds,
  onToggle,
}) {
  return (
    <li
      className={`instruction-item${isChecked ? " instruction-item--checked" : ""}${
        isCurrent ? " instruction-item--current" : ""
      }${!checkboxVisible ? " instruction-item--reading" : ""}`}
    >
      <span className="instruction-item__number">{String(index + 1).padStart(2, "0")}</span>
      <label
        className={`instruction-item__label${canSelect ? "" : " instruction-item__label--disabled"}`}
      >
        {checkboxVisible ? (
          <>
            <input
              className="instruction-item__input"
              type="checkbox"
              checked={isChecked}
              onChange={() => onToggle(index)}
              disabled={!canSelect}
              aria-label={`Acknowledge instruction ${index + 1}`}
            />
            <span className="instruction-item__checkbox" aria-hidden="true">
              {isChecked ? <CheckIcon /> : null}
            </span>
          </>
        ) : (
          <span
            className={`instruction-item__checkbox-placeholder${
              isCurrent ? " instruction-item__checkbox-placeholder--active" : ""
            }`}
            aria-hidden="true"
          />
        )}
        <span className="instruction-item__content">
          <span className="instruction-item__text">{instruction}</span>
          {waitingForDelay ? (
            <span
              className="instruction-item__status instruction-item__status--active"
              aria-live="polite"
            >
              Checkbox available in {remainingSeconds} second{remainingSeconds === 1 ? "" : "s"}.
            </span>
          ) : null}
        </span>
      </label>
    </li>
  );
}
