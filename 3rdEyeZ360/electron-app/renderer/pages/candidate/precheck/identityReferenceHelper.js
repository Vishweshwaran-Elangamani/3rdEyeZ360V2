import {
  fetchIdentityReferenceStatus,
  saveIdentityReferenceStatus,
} from "../../../services/api/candidateApi";
import { toIdentityImageSource } from "./preCheckUtils";

export async function loadOrMigrateIdentityReference({
  assessmentId,
  token,
  interviewAssignmentId,
  interviewProfilePictureUrl,
}) {
  let referenceResponse = await fetchIdentityReferenceStatus(assessmentId, token);

  if (referenceResponse.status === 404 && interviewAssignmentId && interviewProfilePictureUrl) {
    const savedPhoto = String(interviewProfilePictureUrl);
    const match = savedPhoto.match(
      /^data:image[/](?:jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/i,
    );
    if (!match) {
      return {
        status: "non_embedded_photo",
        message:
          "Existing interview photo is not an embedded image. Restore its original image data before biometric setup.",
      };
    }

    const migrated = await saveIdentityReferenceStatus(
      assessmentId,
      {
        image_b64: match[1],
        captured_at: new Date().toISOString(),
        validation: { valid: true, source: "existing_interview_profile" },
      },
      token,
    );
    if (migrated.status < 200 || migrated.status >= 300) {
      throw new Error(
        migrated.data?.detail ||
          "Existing interview photo could not be linked to biometric monitoring.",
      );
    }
    referenceResponse = await fetchIdentityReferenceStatus(assessmentId, token);
  }

  if (referenceResponse.status === 404) return { status: "missing" };
  const existing = referenceResponse.data || {};
  if (referenceResponse.status < 200 || referenceResponse.status >= 300) {
    throw new Error(
      existing?.detail || existing?.message || "Unable to load the existing identity photo.",
    );
  }

  const status = String(existing?.status || "VALIDATED").toUpperCase();
  const referencePhoto = toIdentityImageSource(existing);
  const referenceId =
    existing?.reference_id ||
    existing?.referenceid ||
    existing?.identity_reference_id ||
    existing?.identityReferenceId ||
    null;
  const referenceObject =
    existing?.evidence_object ||
    existing?.evidenceobject ||
    existing?.object_name ||
    existing?.objectName ||
    null;

  if (status !== "VALIDATED" || !referenceId || !referenceObject) {
    return { status: "missing" };
  }

  return {
    status: "found",
    reference: {
      referencePhoto,
      photoCapturedAt: existing?.captured_at || existing?.capturedat || null,
      referenceId,
      referenceObject,
      referenceBucket:
        existing?.evidence_bucket ||
        existing?.evidencebucket ||
        existing?.bucket ||
        existing?.bucket_name ||
        null,
      status: "VALIDATED",
      validation: existing?.validation || null,
      reused: true,
    },
  };
}

export async function persistValidatedIdentityPhoto({
  assessmentId,
  token,
  image,
  capturedAt,
  validationResult,
  interviewAssignmentId,
  interviewProfilePictureUrl,
}) {
  if (interviewAssignmentId) {
    if (!interviewProfilePictureUrl) {
      throw new Error(
        "Complete interview profile setup, including date of birth, before biometric PreCheck.",
      );
    }
    if (!assessmentId || assessmentId === "—") {
      throw new Error("Interview assessment ID missing for biometric reference.");
    }
    const storedPhoto = String(image).startsWith("data:")
      ? image
      : `data:image/jpeg;base64,${image}`;
    const identityResponse = await saveIdentityReferenceStatus(
      assessmentId,
      { image_b64: image, captured_at: capturedAt, validation: validationResult },
      token,
    );
    const identityStored = identityResponse.data || {};
    if (
      identityResponse.status < 200 ||
      identityResponse.status >= 300 ||
      String(identityStored.status || "").toUpperCase() !== "VALIDATED"
    ) {
      throw new Error(
        identityStored.detail ||
          identityStored.message ||
          "Interview biometric reference storage failed.",
      );
    }
    return { stored: identityStored, referencePhoto: storedPhoto };
  }

  const storedResponse = await saveIdentityReferenceStatus(
    assessmentId,
    { image_b64: image, captured_at: capturedAt, validation: validationResult },
    token,
  );
  const stored = storedResponse.data || {};
  if (
    storedResponse.status < 200 ||
    storedResponse.status >= 300 ||
    String(stored?.status || "").toUpperCase() !== "VALIDATED"
  ) {
    throw new Error(stored?.detail || stored?.message || "Photo storage failed.");
  }
  return { stored, referencePhoto: toIdentityImageSource(stored) || image };
}

export function waitForModalVideoReady(modalVideo, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    let finished = false;
    let timeoutId = null;

    const cleanup = () => {
      if (timeoutId) window.clearTimeout(timeoutId);
      modalVideo.removeEventListener("loadedmetadata", ready);
      modalVideo.removeEventListener("canplay", ready);
    };

    const ready = () => {
      if (
        finished ||
        modalVideo.readyState < 2 ||
        modalVideo.videoWidth <= 0 ||
        modalVideo.videoHeight <= 0
      ) {
        return;
      }
      finished = true;
      cleanup();
      resolve();
    };

    timeoutId = window.setTimeout(() => {
      if (finished) return;
      finished = true;
      cleanup();
      reject(new Error("The capture camera preview did not become ready."));
    }, timeoutMs);

    modalVideo.addEventListener("loadedmetadata", ready);
    modalVideo.addEventListener("canplay", ready);
    ready();
  });
}
