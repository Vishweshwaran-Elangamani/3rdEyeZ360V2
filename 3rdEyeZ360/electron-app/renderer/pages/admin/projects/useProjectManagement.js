import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createProject,
  deleteProject,
  fetchProjectMembers,
  fetchProjectMembershipOverview,
  fetchProjects,
  fetchUsersByRole,
  mapProjectMembers,
  renameProject,
  unmapProjectMembers,
} from "../../../services/api/adminApi";
import { ROLE_CONFIG, getUserId } from "./projectConstants";

function getErrorText(error) {
  return error?.response?.data?.detail || error?.message || "The operation could not be completed.";
}

export function useProjectManagement() {
  const [projects, setProjects] = useState([]);
  const [selected, setSelected] = useState(null);
  const [members, setMembers] = useState([]);
  const [users, setUsers] = useState([]);
  const [role, setRole] = useState("Candidate");
  const [memberFilter, setMemberFilter] = useState("mapped");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [membershipOverview, setMembershipOverview] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState(null);
  const [projectName, setProjectName] = useState("");

  const activeRole = useMemo(
    () => ROLE_CONFIG.find((item) => item.key === role) || ROLE_CONFIG[0],
    [role],
  );

  const showResult = useCallback(
    (title, description, tone = "success") =>
      setModal({ type: "result", title, description, tone }),
    [],
  );

  const load = useCallback(async () => {
    const next = await fetchProjects();
    setProjects(next);
    setSelected((current) =>
      current ? next.find((project) => project.project_id === current.project_id) || null : current,
    );
  }, []);

  const selectedProjectId = selected?.project_id;

  const loadMembers = useCallback(async () => {
    if (!selectedProjectId) return;
    const [membersData, usersData, overviewData] = await Promise.all([
      fetchProjectMembers(selectedProjectId),
      fetchUsersByRole(role),
      fetchProjectMembershipOverview(selectedProjectId, role),
    ]);
    setMembers(membersData);
    setUsers(usersData);
    setMembershipOverview(overviewData);
    setSelectedIds([]);
  }, [selectedProjectId, role]);

  useEffect(() => {
    let cancelled = false;
    fetchProjects()
      .then((next) => {
        if (cancelled) return;
        setProjects(next);
        setSelected((current) =>
          current
            ? next.find((project) => project.project_id === current.project_id) || null
            : current,
        );
      })
      .catch((error) => {
        if (!cancelled) showResult("Unable to load projects", getErrorText(error), "danger");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [showResult]);

  useEffect(() => {
    if (!selectedProjectId) return undefined;
    let cancelled = false;
    Promise.all([
      fetchProjectMembers(selectedProjectId),
      fetchUsersByRole(role),
      fetchProjectMembershipOverview(selectedProjectId, role),
    ])
      .then(([membersData, usersData, overviewData]) => {
        if (cancelled) return;
        setMembers(membersData);
        setUsers(usersData);
        setMembershipOverview(overviewData);
        setSelectedIds([]);
      })
      .catch((error) => {
        if (!cancelled) showResult("Unable to load members", getErrorText(error), "danger");
      });
    return () => {
      cancelled = true;
    };
  }, [selectedProjectId, role, showResult]);

  const runAction = async (action, success) => {
    setBusy(true);
    try {
      await action();
      setModal(null);
      if (success) showResult(success.title, success.description);
    } catch (error) {
      showResult("Operation failed", getErrorText(error), "danger");
    } finally {
      setBusy(false);
    }
  };

  const mappedIds = useMemo(
    () => new Set(members.filter((member) => member.role === role).map((member) => member.user_id)),
    [members, role],
  );
  const mappedCount = useMemo(
    () => users.filter((user) => mappedIds.has(getUserId(user))).length,
    [users, mappedIds],
  );
  const unmappedCount = Math.max(0, users.length - mappedCount);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users
      .filter((user) => {
        const mapped = mappedIds.has(getUserId(user));
        const matchesMembership = memberFilter === "mapped" ? mapped : !mapped;
        const matchesSearch = `${user.name || ""} ${user.email || ""}`
          .toLowerCase()
          .includes(query);
        return matchesMembership && matchesSearch;
      })
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
  }, [users, search, mappedIds, memberFilter]);

  const selectedUsers = useMemo(
    () => users.filter((user) => selectedIds.includes(getUserId(user))),
    [users, selectedIds],
  );
  const mappedSelected = selectedIds.filter((id) => mappedIds.has(id));
  const availableSelected = selectedIds.filter((id) => !mappedIds.has(id));
  const allVisibleSelected =
    filtered.length > 0 && filtered.every((user) => selectedIds.includes(getUserId(user)));

  const openCreate = () => {
    setProjectName("");
    setModal({ type: "create" });
  };

  const openRename = (project) => {
    setProjectName(project.project_name);
    setModal({ type: "rename", project });
  };

  const handleCreate = () =>
    runAction(
      async () => {
        await createProject(projectName);
        await load();
      },
      { title: "Project created", description: `${projectName} is ready for member mapping.` },
    );

  const handleRename = () =>
    runAction(
      async () => {
        await renameProject(modal.project.project_id, projectName);
        await load();
      },
      { title: "Project renamed", description: `The project name is now ${projectName}.` },
    );

  const handleDelete = () =>
    runAction(
      async () => {
        const project = modal.project;
        await deleteProject(project.project_id);
        if (selected?.project_id === project.project_id) setSelected(null);
        await load();
      },
      {
        title: "Project deleted",
        description: `${modal.project.project_name} was deleted and its active member mappings were removed.`,
      },
    );

  const handleMap = () =>
    runAction(
      async () => {
        await mapProjectMembers(selected.project_id, modal.ids, role);
        await Promise.all([load(), loadMembers()]);
      },
      {
        title: "Members mapped",
        description: `${modal.ids.length} ${modal.ids.length === 1 ? activeRole.singular : activeRole.plural} mapped to ${selected.project_name}.`,
      },
    );

  const handleUnmap = () =>
    runAction(
      async () => {
        await unmapProjectMembers(selected.project_id, modal.ids, role);
        await Promise.all([load(), loadMembers()]);
      },
      {
        title: "Members unmapped",
        description: `${modal.ids.length} ${modal.ids.length === 1 ? activeRole.singular : activeRole.plural} removed from ${selected.project_name}.`,
      },
    );

  const operationNames = selectedUsers.map((user) => user.name || user.email).slice(0, 6);
  const mappingList =
    modal?.type === "map" ? selectedUsers.filter((user) => modal.ids.includes(getUserId(user))) : [];

  return {
    projects,
    selected,
    setSelected,
    role,
    setRole,
    activeRole,
    memberFilter,
    setMemberFilter,
    search,
    setSearch,
    selectedIds,
    setSelectedIds,
    membershipOverview,
    loading,
    busy,
    modal,
    setModal,
    projectName,
    setProjectName,
    mappedIds,
    mappedCount,
    unmappedCount,
    filtered,
    mappedSelected,
    availableSelected,
    allVisibleSelected,
    operationNames,
    mappingList,
    openCreate,
    openRename,
    showMap: () => setModal({ type: "map", ids: availableSelected }),
    showUnmap: () => setModal({ type: "unmap", ids: mappedSelected }),
    handleCreate,
    handleRename,
    handleDelete,
    handleMap,
    handleUnmap,
  };
}
