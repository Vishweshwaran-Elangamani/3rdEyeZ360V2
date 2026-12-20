import React from "react";
import { GradientButton } from "../ui";
import { safeText } from "../utils/adminUtils";
import "../../../styles/admin/AdminCreateUserModal.css";

const USER_FIELDS = [
  { label: "First Name", key: "first_name", type: "text" },
  { label: "Last Name", key: "last_name", type: "text" },
  { label: "Email", key: "email", type: "email" },
];

export default function AdminCreateUserModal({
  showCreate,
  setShowCreate,
  creating,
  newUser,
  setNewUser,
  createError,
  createSuccess,
  createUser,
}) {
  if (!showCreate) return null;

  return (
    <div
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !creating) setShowCreate(false);
      }}
      className="adm-create-modal__backdrop"
    >
      <div className="adm-create-modal">
        <h3 className="adm-create-modal__title">Create {newUser.role}</h3>
        <div className="adm-create-modal__sub">
          The user will receive an email to set their password.
        </div>

        {createError ? (
          <div className="adm-create-modal__error" role="alert">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="adm-create-modal__error-icon">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            {safeText(createError)}
          </div>
        ) : null}

        {createSuccess ? (
          <div className="adm-create-modal__success" role="status">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            {safeText(createSuccess)}
          </div>
        ) : null}

        {USER_FIELDS.map(({ label, key, type }) => (
          <div key={key} className="adm-create-modal__field">
            <label className="adm-create-modal__label">{label}</label>
            <input
              type={type}
              value={newUser[key]}
              onChange={(event) => setNewUser((prev) => ({ ...prev, [key]: event.target.value }))}
              className="adm-create-modal__input"
            />
          </div>
        ))}

        <div className="adm-create-modal__role-field">
          <label className="adm-create-modal__label">Role</label>
          <input
            type="text"
            value={newUser.role}
            disabled
            className="adm-create-modal__input adm-create-modal__input--disabled"
          />
        </div>

        <div className="adm-create-modal__actions">
          <button
            type="button"
            onClick={() => setShowCreate(false)}
            disabled={creating}
            className="adm-create-modal__cancel-btn"
          >
            Cancel
          </button>
          <GradientButton
            onClick={createUser}
            disabled={creating}
            className="adm-create-modal__submit-btn"
          >
            {creating ? (
              <>
                <span className="adm-create-modal__spinner" aria-hidden="true" />
                Creating...
              </>
            ) : (
              "Create User"
            )}
          </GradientButton>
        </div>
      </div>
    </div>
  );
}
