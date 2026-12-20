export const LOCK_STATE = {
  IDLE: "idle",
  SUCCESS: "success",
  ERROR: "error",
};

export const FLOAT_SYMBOLS = [
  { top: "12%", left: "8%", size: 46, dur: 14, delay: 0, type: "eye" },
  { top: "22%", left: "72%", size: 38, dur: 18, delay: 2, type: "mic" },
  { top: "48%", left: "18%", size: 42, dur: 16, delay: 4, type: "shield" },
  { top: "38%", left: "82%", size: 40, dur: 20, delay: 1, type: "chip" },
  { top: "68%", left: "12%", size: 36, dur: 15, delay: 3, type: "face" },
  { top: "72%", left: "68%", size: 44, dur: 22, delay: 2.5, type: "wave" },
  { top: "85%", left: "40%", size: 34, dur: 17, delay: 5, type: "lock" },
];

export const VALUE_STRIP = [
  { label: "AI+", caption: "Live behavior analysis" },
  { label: "360°", caption: "Audio, video & screen watch" },
];

export function getFriendlyLoginError(err) {
  if (!err) return "Something went wrong. Please try again.";

  if (err.code === "ERR_NETWORK" || err.message === "Network Error") {
    return "Unable to reach the server. Check your internet connection and try again.";
  }
  if (err.code === "ECONNABORTED") {
    return "The request took too long. Please try again.";
  }

  const status = err?.response?.status;
  const data = err?.response?.data;

  let rawText = "";
  if (typeof data === "string") {
    rawText = data;
  } else if (data && typeof data === "object") {
    rawText = [data.detail, data.message, data.error, data.error_description]
      .filter(Boolean)
      .map((value) => (typeof value === "string" ? value : JSON.stringify(value)))
      .join(" ");
  }
  rawText = rawText.toLowerCase();

  if (
    status === 401 ||
    rawText.includes("invalid_grant") ||
    rawText.includes("invalid user credentials") ||
    rawText.includes("invalid credentials") ||
    rawText.includes("wrong password") ||
    rawText.includes("incorrect password")
  ) {
    return "Incorrect email or password. Please try again.";
  }
  if (rawText.includes("user not found") || rawText.includes("no such user")) {
    return "No account found with this email address.";
  }
  if (rawText.includes("disabled")) {
    return "Your account has been disabled. Please contact your administrator.";
  }
  if (rawText.includes("locked")) {
    return "Your account is temporarily locked. Please try again later.";
  }
  if (rawText.includes("not verified") || rawText.includes("email not verified")) {
    return "Please verify your email address before signing in.";
  }
  if (status === 429 || rawText.includes("too many")) {
    return "Too many sign-in attempts. Please wait a moment and try again.";
  }
  if (status === 403) {
    return "You don't have permission to access this workspace.";
  }
  if (status === 404) {
    return "Sign-in service is unavailable. Please contact support.";
  }
  if (status >= 500) {
    return "The server is currently unavailable. Please try again in a few moments.";
  }
  return "Unable to sign in. Please check your credentials and try again.";
}
