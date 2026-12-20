import React, { useCallback, useMemo, useRef, useState } from "react";
import useAuthStore from "../../store/authStore";
import { useTheme } from "../../utils/theme";
import ProjectManagement from "./projects/ProjectManagement";
import { Pagination } from "./ui";
import AdminBulkUploadModal from "./modals/AdminBulkUploadModal";
import AdminCreateUserModal from "./modals/AdminCreateUserModal";
import { useAdminPanelData } from "./panel/useAdminPanelData";
import { useAdminUserModals } from "./panel/useAdminUserModals";
import { AdminHeaderBar } from "./panel/AdminHeaderBar";
import { AdminDashboardTab } from "./panel/AdminDashboardTab";
import { AdminUsersTab } from "./panel/AdminUsersTab";
import { AdminExamsTab } from "./panel/AdminExamsTab";
import { AdminAuditLogsTab } from "./panel/AdminAuditLogsTab";
import "../../styles/admin/AdminPanel.css";

const USER_TABS = ["Candidates", "Examiners", "Interviewers", "Temporary Candidates"];

export default function AdminPanel() {
  const { theme, toggleTheme, t } = useTheme();
  const { user, accessToken } = useAuthStore();

  const [tab, setTab] = useState("Dashboard");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [examFilter, setExamFilter] = useState("all");
  const [examSearch, setExamSearch] = useState("");
  const [examView, setExamView] = useState(
    () => localStorage.getItem("3rdeyez360.examView") || "grid",
  );
  const [examPage, setExamPage] = useState(1);
  const [examPageSize, setExamPageSize] = useState(12);
  const [userView, setUserView] = useState(
    () => localStorage.getItem("3rdeyez360.userView") || "grid",
  );
  const [userPage, setUserPage] = useState(1);
  const [userPageSize, setUserPageSize] = useState(24);
  const [auditPage, setAuditPage] = useState(1);
  const [auditPageSize, setAuditPageSize] = useState(25);
  const [headerCollapsed, setHeaderCollapsed] = useState(false);

  const contentScrollRef = useRef(null);

  const handleContentScroll = useCallback((event) => {
    const shouldCollapse = event.currentTarget.scrollTop > 28;
    setHeaderCollapsed((current) => (current === shouldCollapse ? current : shouldCollapse));
  }, []);

  const handleSelectTab = useCallback((nextTab) => {
    setTab(nextTab);
    setStatusFilter("all");
    setSearch("");
    setExamFilter("all");
    setExamSearch("");
    setExamPage(1);
    setUserPage(1);
    setAuditPage(1);
    setHeaderCollapsed(false);
    if (contentScrollRef.current) contentScrollRef.current.scrollTop = 0;
  }, []);

  const data = useAdminPanelData({ accessToken, tab });
  const modals = useAdminUserModals({
    accessToken,
    tab,
    loadStats: data.loadStats,
    loadUsers: data.loadUsers,
  });

  const changeUserView = (view) => {
    setUserView(view);
    setUserPage(1);
    try {
      localStorage.setItem("3rdeyez360.userView", view);
    } catch (error) {
      console.warn("Unable to save userView preference:", error);
    }
  };

  const changeExamView = (view) => {
    setExamView(view);
    setExamPage(1);
    try {
      localStorage.setItem("3rdeyez360.examView", view);
    } catch (error) {
      console.warn("Unable to save examView preference:", error);
    }
  };

  const filteredUsers = useMemo(() => {
    const query = search.toLowerCase();
    return data.users.filter((u) => {
      const matchesSearch =
        !query || u.name?.toLowerCase().includes(query) || u.email?.toLowerCase().includes(query);
      if (!matchesSearch) return false;
      if (statusFilter === "active") return u.status === "Active";
      if (statusFilter === "disabled") return u.status !== "Active";
      return true;
    });
  }, [data.users, search, statusFilter]);

  const userTotalPages = Math.max(1, Math.ceil(filteredUsers.length / userPageSize));
  const safeUserPage = Math.min(userPage, userTotalPages);
  const pagedUsers = filteredUsers.slice(
    (safeUserPage - 1) * userPageSize,
    safeUserPage * userPageSize,
  );

  const filteredExams = useMemo(() => {
    const query = examSearch.toLowerCase();
    return data.exams.filter((e) => {
      const matchesSearch =
        !query ||
        e.name?.toLowerCase().includes(query) ||
        String(e.date).toLowerCase().includes(query);
      if (!matchesSearch) return false;
      const status = String(e.status).toUpperCase();
      if (examFilter === "running") return status === "RUNNING";
      if (examFilter === "published") return status === "PUBLISHED" || status === "DRAFT";
      if (examFilter === "completed") return status === "COMPLETED" || status === "TERMINATED";
      return true;
    });
  }, [data.exams, examSearch, examFilter]);

  const examTotalPages = Math.max(1, Math.ceil(filteredExams.length / examPageSize));
  const safeExamPage = Math.min(examPage, examTotalPages);
  const pagedExams = filteredExams.slice(
    (safeExamPage - 1) * examPageSize,
    safeExamPage * examPageSize,
  );

  const auditTotalPages = Math.max(1, Math.ceil(data.auditLogs.length / auditPageSize));
  const safeAuditPage = Math.min(auditPage, auditTotalPages);
  const pagedAuditLogs = data.auditLogs.slice(
    (safeAuditPage - 1) * auditPageSize,
    safeAuditPage * auditPageSize,
  );

  const isUserTab = USER_TABS.includes(tab);

  return (
    <div data-theme={theme} className="adm-panel">
      <div className="adm-panel__blob adm-panel__blob--primary" aria-hidden="true" />
      <div className="adm-panel__blob adm-panel__blob--secondary" aria-hidden="true" />

      <AdminHeaderBar
        user={user}
        theme={theme}
        onToggleTheme={toggleTheme}
        tab={tab}
        onSelectTab={handleSelectTab}
        headerCollapsed={headerCollapsed}
      />

      <div
        ref={contentScrollRef}
        className="admin-content adm-panel__scroll"
        onScroll={handleContentScroll}
      >
        <div className="adm-panel__container">
          {tab === "Dashboard" ? (
            <AdminDashboardTab
              t={t}
              stats={data.stats}
              exams={data.exams}
              auditLogs={data.auditLogs}
              onSelectTab={handleSelectTab}
            />
          ) : null}

          {isUserTab ? (
            <AdminUsersTab
              tab={tab}
              users={data.users}
              filtered={filteredUsers}
              pagedUsers={pagedUsers}
              rowMessage={data.rowMessage}
              search={search}
              onSearchChange={(val) => {
                setSearch(val);
                setUserPage(1);
              }}
              statusFilter={statusFilter}
              onStatusFilterChange={(val) => {
                setStatusFilter(val);
                setUserPage(1);
              }}
              userView={userView}
              onChangeUserView={changeUserView}
              onOpenBulkUpload={modals.openBulkUpload}
              onOpenCreateModal={modals.openCreateModal}
              onToggleUserStatus={data.toggleUserStatus}
              onResendPasswordEmail={data.resendPasswordEmail}
              sendingEmailFor={data.sendingEmailFor}
            />
          ) : null}

          {tab === "Project Management" ? <ProjectManagement /> : null}

          {tab === "Exams" ? (
            <AdminExamsTab
              exams={data.exams}
              filteredExams={filteredExams}
              pagedExams={pagedExams}
              examSearch={examSearch}
              onExamSearchChange={(val) => {
                setExamSearch(val);
                setExamPage(1);
              }}
              examFilter={examFilter}
              onExamFilterChange={(val) => {
                setExamFilter(val);
                setExamPage(1);
              }}
              examView={examView}
              onChangeExamView={changeExamView}
            />
          ) : null}

          {tab === "Audit Logs" ? (
            <AdminAuditLogsTab auditLogs={data.auditLogs} pagedAuditLogs={pagedAuditLogs} />
          ) : null}
        </div>
      </div>

      {isUserTab && filteredUsers.length > 0 ? (
        <div className="admin-fixed-pagination-shell adm-panel__pagination-shell">
          <div className="adm-panel__pagination-inner">
            <Pagination
              page={safeUserPage}
              totalItems={filteredUsers.length}
              pageSize={userPageSize}
              onPageChange={setUserPage}
              onPageSizeChange={(size) => {
                setUserPageSize(size);
                setUserPage(1);
              }}
              pageSizeOptions={userView === "grid" ? [12, 24, 48] : [25, 50, 100]}
            />
          </div>
        </div>
      ) : null}

      {tab === "Exams" && filteredExams.length > 0 ? (
        <div className="admin-fixed-pagination-shell adm-panel__pagination-shell">
          <div className="adm-panel__pagination-inner">
            <Pagination
              page={safeExamPage}
              totalItems={filteredExams.length}
              pageSize={examPageSize}
              onPageChange={setExamPage}
              onPageSizeChange={(size) => {
                setExamPageSize(size);
                setExamPage(1);
              }}
              pageSizeOptions={examView === "grid" ? [12, 24, 48] : [25, 50, 100]}
            />
          </div>
        </div>
      ) : null}

      {tab === "Audit Logs" ? (
        <div className="admin-fixed-pagination-shell adm-panel__pagination-shell">
          <div className="adm-panel__pagination-inner">
            <Pagination
              page={safeAuditPage}
              totalItems={data.auditLogs.length}
              pageSize={auditPageSize}
              onPageChange={setAuditPage}
              onPageSizeChange={(size) => {
                setAuditPageSize(size);
                setAuditPage(1);
              }}
            />
          </div>
        </div>
      ) : null}

      <AdminBulkUploadModal
        showBulkUpload={modals.showBulkUpload}
        setShowBulkUpload={modals.setShowBulkUpload}
        bulkFile={modals.bulkFile}
        bulkRows={modals.bulkRows}
        bulkSummary={modals.bulkSummary}
        bulkValidating={modals.bulkValidating}
        bulkCreating={modals.bulkCreating}
        bulkProgress={modals.bulkProgress}
        bulkProgressStage={modals.bulkProgressStage}
        bulkError={modals.bulkError}
        validateBulkFile={modals.validateBulkFile}
        createBulkUsers={modals.createBulkUsers}
      />

      <AdminCreateUserModal
        showCreate={modals.showCreate}
        setShowCreate={modals.setShowCreate}
        creating={modals.creating}
        newUser={modals.newUser}
        setNewUser={modals.setNewUser}
        createError={modals.createError}
        createSuccess={modals.createSuccess}
        createUser={modals.createUser}
      />
    </div>
  );
}
