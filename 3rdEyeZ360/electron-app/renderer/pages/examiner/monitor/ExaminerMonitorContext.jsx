import React, { createContext, useContext } from "react";

const ExaminerMonitorContext = createContext(null);

export function ExaminerMonitorProvider({ value, children }) {
  return (
    <ExaminerMonitorContext.Provider value={value}>{children}</ExaminerMonitorContext.Provider>
  );
}

export function useExaminerMonitorContext() {
  const ctx = useContext(ExaminerMonitorContext);
  if (!ctx) {
    throw new Error("useExaminerMonitorContext must be used within ExaminerMonitorProvider");
  }
  return ctx;
}
