import { useCallback, useState } from "react";
import {
  createAdminUser,
  createBulkUsersFile,
  validateBulkUsersFile,
} from "../../../services/api/adminApi";
import { extractErrorMessage } from "../utils/adminUtils";
import { roleForTab } from "./useAdminPanelData";

function encodeFileBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || "").split(",")[1] || "");
    reader.onerror = () => reject(new Error("Unable to read the selected file"));
    reader.readAsDataURL(file);
  });
}

export function useAdminUserModals({ accessToken, tab, loadStats, loadUsers }) {
  const [showCreate, setShowCreate] = useState(false);
  const [newUser, setNewUser] = useState({
    first_name: "",
    last_name: "",
    email: "",
    role: "Candidate",
  });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createSuccess, setCreateSuccess] = useState("");

  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [bulkFile, setBulkFile] = useState(null);
  const [bulkFileBase64, setBulkFileBase64] = useState("");
  const [bulkRows, setBulkRows] = useState([]);
  const [bulkSummary, setBulkSummary] = useState(null);
  const [bulkError, setBulkError] = useState("");
  const [bulkValidating, setBulkValidating] = useState(false);
  const [bulkCreating, setBulkCreating] = useState(false);
  const [bulkProgress, setBulkProgress] = useState(0);
  const [bulkProgressStage, setBulkProgressStage] = useState("");

  const openCreateModal = useCallback(() => {
    setShowCreate(true);
    setCreateError("");
    setCreateSuccess("");
    setNewUser({
      first_name: "",
      last_name: "",
      email: "",
      role: roleForTab(tab),
    });
  }, [tab]);

  const createUser = useCallback(async () => {
    setCreating(true);
    setCreateError("");
    setCreateSuccess("");

    if (!accessToken) {
      setCreateError("Authentication token is missing. Please sign in again.");
      setCreating(false);
      return;
    }
    if (!newUser.first_name.trim()) {
      setCreateError("First name is required");
      setCreating(false);
      return;
    }
    if (!newUser.last_name.trim()) {
      setCreateError("Last name is required");
      setCreating(false);
      return;
    }
    if (!newUser.email.trim()) {
      setCreateError("Email is required");
      setCreating(false);
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newUser.email.trim())) {
      setCreateError("Please enter a valid email address");
      setCreating(false);
      return;
    }

    try {
      const fullName = `${newUser.first_name.trim()} ${newUser.last_name.trim()}`.trim();
      const data = await createAdminUser({
        name: fullName,
        email: newUser.email.trim().toLowerCase(),
        role: newUser.role,
      });

      setCreateSuccess(data?.message || "User created successfully.");
      setNewUser({
        first_name: "",
        last_name: "",
        email: "",
        role: roleForTab(tab),
      });

      await loadStats();
      await loadUsers(roleForTab(tab));

      window.setTimeout(() => {
        setShowCreate(false);
        setCreateSuccess("");
      }, 1200);
    } catch (error) {
      console.error("Create user failed", error?.response?.data || error.message);
      setCreateError(extractErrorMessage(error, "Failed to create user"));
    } finally {
      setCreating(false);
    }
  }, [accessToken, loadStats, loadUsers, newUser, tab]);

  const resetBulkUpload = useCallback(() => {
    setBulkFile(null);
    setBulkFileBase64("");
    setBulkRows([]);
    setBulkSummary(null);
    setBulkError("");
    setBulkProgress(0);
    setBulkProgressStage("");
  }, []);

  const openBulkUpload = useCallback(() => {
    resetBulkUpload();
    setShowBulkUpload(true);
  }, [resetBulkUpload]);

  const validateBulkFile = useCallback(
    async (file) => {
      if (!file) return;
      const extension = file.name.toLowerCase().split(".").pop();
      if (!["csv", "xlsx"].includes(extension)) {
        setBulkError("Only CSV and XLSX files are supported.");
        return;
      }
      setBulkValidating(true);
      setBulkError("");
      setBulkSummary(null);
      setBulkProgress(0);
      setBulkProgressStage("");
      try {
        const contentBase64 = await encodeFileBase64(file);
        const data = await validateBulkUsersFile({ filename: file.name, contentBase64 });
        setBulkFile(file);
        setBulkFileBase64(contentBase64);
        setBulkRows(data?.rows || []);
        setBulkSummary({
          total: data?.total || 0,
          valid: data?.valid || 0,
          invalid: data?.invalid || 0,
        });
      } catch (error) {
        resetBulkUpload();
        setBulkError(extractErrorMessage(error, "Unable to validate the selected file"));
      } finally {
        setBulkValidating(false);
      }
    },
    [resetBulkUpload],
  );

  const createBulkUsers = useCallback(async () => {
    if (!bulkFile || !bulkFileBase64 || !bulkSummary?.valid) return;

    setBulkCreating(true);
    setBulkError("");
    setBulkProgress(1);
    setBulkProgressStage("Preparing secure upload...");

    try {
      const data = await createBulkUsersFile({
        filename: bulkFile.name,
        contentBase64: bulkFileBase64,
        onUploadProgress: (progressEvent) => {
          if (!progressEvent.total) {
            setBulkProgress((current) => Math.max(current, 12));
            setBulkProgressStage("Uploading user file...");
            return;
          }
          const uploadPercent = Math.round((progressEvent.loaded / progressEvent.total) * 85);
          setBulkProgress(Math.max(1, Math.min(85, uploadPercent)));
          setBulkProgressStage("Uploading user file...");
        },
      });

      setBulkProgress(92);
      setBulkProgressStage("Creating user accounts...");

      setBulkRows(data?.results || []);
      setBulkSummary({
        total: data?.total || 0,
        created: data?.created || 0,
        failed: data?.failed || 0,
        complete: true,
      });

      await loadStats();
      await loadUsers(roleForTab(tab));

      setBulkProgress(100);
      setBulkProgressStage("Bulk upload completed");
    } catch (error) {
      setBulkProgress(0);
      setBulkProgressStage("");
      setBulkError(extractErrorMessage(error, "Bulk user creation failed"));
    } finally {
      setBulkCreating(false);
    }
  }, [bulkFile, bulkFileBase64, bulkSummary, loadStats, loadUsers, tab]);

  return {
    showCreate,
    setShowCreate,
    newUser,
    setNewUser,
    creating,
    createError,
    createSuccess,
    openCreateModal,
    createUser,
    showBulkUpload,
    setShowBulkUpload,
    bulkFile,
    bulkRows,
    bulkSummary,
    bulkError,
    bulkValidating,
    bulkCreating,
    bulkProgress,
    bulkProgressStage,
    openBulkUpload,
    validateBulkFile,
    createBulkUsers,
  };
}
