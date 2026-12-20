import React from "react";

export const ROLE_CONFIG = [
  {
    key: "Candidate",
    label: "Candidates",
    singular: "candidate",
    plural: "candidates",
    shortLabel: "Candidates",
    countKey: "candidate_count",
  },
  {
    key: "Examiner",
    label: "Examiners",
    singular: "examiner",
    plural: "examiners",
    shortLabel: "Examiners",
    countKey: "examiner_count",
  },
  {
    key: "Interviewer",
    label: "Interviewers",
    singular: "interviewer",
    plural: "interviewers",
    shortLabel: "Interviewers",
    countKey: "interviewer_count",
  },
  {
    key: "TemporaryCandidate",
    label: "Temporary Candidates",
    singular: "temporary candidate",
    plural: "temporary candidates",
    shortLabel: "Temp Candidates",
    countKey: "temporary_candidate_count",
  },
];

export function getUserId(user) {
  return user?.user_id || user?.userid || "";
}

export function formatProjectName(value) {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9 _-]/g, "")
    .slice(0, 20);
}

export function formatProjectSummary(project) {
  return `${project?.candidate_count || 0} Candidates · ${project?.examiner_count || 0} Examiners · ${project?.interviewer_count || 0} Interviewers · ${project?.temporary_candidate_count || 0} Temp Candidates`;
}

export function ProjectIcon({ type, size = 18 }) {
  const paths = {
    folder: (
      <>
        <path d="M3 7h6l2 2h10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <path d="M3 7V5a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v2" />
      </>
    ),
    users: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    edit: (
      <>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z" />
      </>
    ),
    trash: <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5" />,
    check: <path d="m5 12 4 4L19 6" />,
    close: <path d="M6 6l12 12M18 6 6 18" />,
    warning: (
      <>
        <path d="M10.3 2.9 1.8 17a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 2.9a2 2 0 0 0-3.4 0z" />
        <path d="M12 9v4M12 17h.01" />
      </>
    ),
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[type]}
    </svg>
  );
}
