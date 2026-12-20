import React from "react";
import StartupSplash from "../components/layout/SplashScreen";
import Login from "../pages/auth/Login";
import CandidateDashboard from "../pages/candidate/CandidateDashboard";
import PreCheck from "../pages/candidate/precheck/PreCheck";
import Instructions from "../pages/candidate/instructions/Instructions";
import WaitScreen from "../pages/candidate/wait/WaitScreen";
import ActiveExam from "../pages/candidate/active-exam/ActiveExam";
import CompletionView from "../pages/candidate/completion/CompletionView";
import ExaminerDashboard from "../pages/examiner/ExaminerDashboard";
import InterviewerDashboard from "../pages/interviewer/InterviewerDashboard";
import TemporaryCandidateDashboard from "../pages/temporary-candidate/TemporaryCandidateDashboard";
import AdminPanel from "../pages/admin/AdminPanel";
import { AppLoadingSplash } from "./AppErrorBoundary";
import { toUpper } from "./appFlowUtils";
import { useAppController } from "./useAppController";

const CANDIDATE_FLOW_SCREENS = ["precheck", "instructions", "wait", "exam"];

export default function App() {
  const app = useAppController();

  if (app.showStartupSplash) {
    return <StartupSplash onFinish={app.finishStartupSplash} />;
  }

  if (!app.hasHydrated) return <AppLoadingSplash text="Restoring session..." />;
  if (app.isLoggingOut) return <AppLoadingSplash text="Signing out..." />;
  if (app.bootstrapping) return <AppLoadingSplash text="Preparing application..." />;

  if (
    CANDIDATE_FLOW_SCREENS.includes(app.screen) &&
    (!app.currentExam || !app.currentAssessment)
  ) {
    if (app.user && app.accessToken && toUpper(app.user.role) === "CANDIDATE") {
      return (
        <CandidateDashboard
          onEnterExam={app.handleEnterExam}
          onLogout={app.handleLogout}
        />
      );
    }
    return <Login onLogin={app.handleLogin} />;
  }

  if (app.screen === "login") return <Login onLogin={app.handleLogin} />;
  if (app.screen === "admin") return <AdminPanel />;
  if (app.screen === "examiner") return <ExaminerDashboard />;
  if (app.screen === "interviewer") return <InterviewerDashboard />;
  if (app.screen === "temporary-candidate") return <TemporaryCandidateDashboard />;

  if (app.screen === "candidate-dashboard") {
    return (
      <CandidateDashboard
        onEnterExam={app.handleEnterExam}
        onLogout={app.handleLogout}
      />
    );
  }

  if (app.screen === "precheck") {
    return (
      <PreCheck
        exam={app.currentExam}
        assessment={app.currentAssessment}
        accessToken={app.accessToken}
        onPass={app.handlePreCheckPass}
        onBack={app.handleReturnToDashboard}
        onLogout={app.handleLogout}
      />
    );
  }

  if (app.screen === "instructions") {
    return (
      <Instructions
        exam={app.currentExam}
        assessment={app.currentAssessment}
        precheckArtifacts={app.precheckArtifacts}
        onStart={app.handleStartMonitoring}
        onBack={() => app.setScreen("precheck")}
        onLogout={app.handleLogout}
      />
    );
  }

  if (app.screen === "wait") {
    return (
      <WaitScreen
        exam={app.currentExam}
        assessment={app.currentAssessment}
        precheckArtifacts={app.precheckArtifacts}
        onExamStart={() => app.setScreen("exam")}
        onLogout={app.handleLogout}
        onComplete={app.handleExamComplete}
        onReturnToDashboard={app.handleReturnToDashboard}
      />
    );
  }

  if (app.screen === "exam") {
    return (
      <ActiveExam
        exam={app.currentExam}
        assessment={app.currentAssessment}
        precheckArtifacts={app.precheckArtifacts}
        onComplete={app.handleExamComplete}
        onLogout={app.handleLogout}
        onReturnToDashboard={app.handleReturnToDashboard}
      />
    );
  }

  if (app.screen === "complete") {
    return (
      <CompletionView
        onLogout={app.handleLogout}
        exam={app.currentExam}
        assessment={app.currentAssessment}
      />
    );
  }

  return <Login onLogin={app.handleLogin} />;
}
