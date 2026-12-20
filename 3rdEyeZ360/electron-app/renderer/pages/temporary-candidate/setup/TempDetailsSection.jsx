import React from "react";
import LocationCapture from "../../../components/interview/location/InterviewLocation";
import { ThemedDobPicker, ThemedSessionSelect } from "../ui";

export function TempDetailsSection({
  theme,
  active,
  accessToken,
  dateOfBirth,
  setDateOfBirth,
  dobError,
  setDobError,
  todayIso,
  session,
  setSession,
  setSetupLocation,
  bypassLocation,
  setBypassLocation,
  setPhotoError,
}) {
  return (
    <div className="tc-modal__right-col">
      <div>
        <label className="tc-modal__field-label">3. Date of Birth *</label>
        <ThemedDobPicker
          value={dateOfBirth}
          maxDate={todayIso}
          hasError={Boolean(dobError)}
          onChange={(val) => {
            setDateOfBirth(val);
            setDobError("");
          }}
        />
        {dobError ? <div className="tc-modal__dob-error">{dobError}</div> : null}
      </div>

      <div>
        <label className="tc-modal__field-label">4. Choose an available interview session *</label>
        <ThemedSessionSelect
          value={session}
          sessions={active.sessions || []}
          onChange={setSession}
        />

        {!(active.sessions || []).length ? (
          <p className="tc-modal__no-sessions">
            No available sessions found for this interview. Please ask the interviewer to check the
            scheduled sessions.
          </p>
        ) : null}
      </div>

      <div>
        <div className="tc-modal__loc-heading">5. Location Verification *</div>

        <div className={`tc-modal__bypass-box ${bypassLocation ? "tc-modal__bypass-box--on" : ""}`}>
          <label className="tc-modal__bypass-label">
            <input
              type="checkbox"
              checked={bypassLocation}
              onChange={(event) => {
                const checked = event.target.checked;
                setBypassLocation(checked);
                if (checked) setPhotoError("");
              }}
              className="tc-modal__bypass-check"
            />
            <span>
              <b>Bypass location verification</b> (Dev mode)
            </span>
          </label>
          <div className="tc-modal__bypass-hint">
            {bypassLocation
              ? "Location check bypassed for local testing. You can save without capturing location."
              : "Toggle on to skip location capture while testing in development."}
          </div>
        </div>

        {!bypassLocation ? (
          <div className="tc-modal__loc-wrap">
            <LocationCapture
              assignmentId={active.assignment_id}
              token={accessToken}
              stage="setup"
              onSaved={setSetupLocation}
              theme={theme}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
