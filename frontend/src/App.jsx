
import { useEffect, useMemo, useState } from "react";

import {
  LayoutDashboard,
  Files,
  CloudUpload,
  Search,
  Bell,
  Settings,
  HelpCircle,
  HardDrive,
  FileText,
  FileImage,
  FileSpreadsheet,
  Download,
  Trash2,
  Plus,
  Cloud,
  Menu,
  X,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  LogOut,
  Eye,
  ArrowUpDown,
  Image,
  FileType,
  Folder,
  Filter,
  Users,
  ShieldCheck,
} from "lucide-react";

import {
  getDocuments,
  uploadDocument,
  downloadDocument,
  getDocumentPreview,
  revokeDocumentPreview,
  deleteDocument,
  getToken,
  getCurrentUser,
  logoutUser,
  getAdminDocuments,
  downloadAdminDocument,
  getAdminDocumentPreview,
  deleteAdminDocument,
} from "./api";

import Auth from "./Auth";
import "./App.css";

// ------------------------------------
// Formatting helpers
// ------------------------------------

function formatSize(bytes) {
  if (!bytes) return "0 KB";

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getFileExtension(filename = "") {
  const parts = filename.toLowerCase().split(".");
  return parts.length > 1 ? parts.pop() : "";
}

function getFileCategory(doc) {
  const extension = getFileExtension(doc.filename);
  const contentType = doc.content_type?.toLowerCase() || "";

  if (extension === "pdf" || contentType === "application/pdf") {
    return "pdf";
  }

  if (
    ["png", "jpg", "jpeg", "gif", "webp"].includes(extension) ||
    contentType.startsWith("image/")
  ) {
    return "image";
  }

  if (
    [
      "doc", "docx", "txt", "rtf", "odt",
      "xls", "xlsx", "csv", "ppt", "pptx",
    ].includes(extension) ||
    contentType.includes("word") ||
    contentType.includes("spreadsheet") ||
    contentType.includes("presentation")
  ) {
    return "document";
  }

  return "other";
}

function getCategoryLabel(category) {
  const labels = {
    pdf: "PDF",
    image: "Image",
    document: "Document",
    other: "Other",
  };

  return labels[category] || "Other";
}

function FileIcon({ contentType, filename }) {
  const category = getFileCategory({
    content_type: contentType,
    filename,
  });

  if (category === "image") {
    return <FileImage className="file-icon image-icon" />;
  }

  if (["xlsx", "xls", "csv"].includes(getFileExtension(filename))) {
    return <FileSpreadsheet className="file-icon sheet-icon" />;
  }

  return <FileText className="file-icon pdf-icon" />;
}

// ------------------------------------
// Categories and sorting
// ------------------------------------

const categories = [
  { id: "all", label: "All Files", icon: Files },
  { id: "pdf", label: "PDFs", icon: FileType },
  { id: "image", label: "Images", icon: Image },
  { id: "document", label: "Documents", icon: FileText },
  { id: "other", label: "Others", icon: Folder },
];

const sortOptions = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "largest", label: "Largest first" },
  { value: "smallest", label: "Smallest first" },
  { value: "name-asc", label: "Name: A to Z" },
  { value: "name-desc", label: "Name: Z to A" },
];

// ------------------------------------
// Main application
// ------------------------------------

function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [activePage, setActivePage] = useState("Dashboard");

  const [documents, setDocuments] = useState([]);
  const [adminDocuments, setAdminDocuments] = useState([]);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");

  const [mobileMenu, setMobileMenu] = useState(false);

  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [previewDoc, setPreviewDoc] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const isAdmin = user?.role === "admin";
  const isAdminDocumentsPage = activePage === "Users' Documents";

  // ------------------------------------
  // Authentication
  // ------------------------------------

  useEffect(() => {
    async function restoreSession() {
      if (!getToken()) {
        setAuthChecking(false);
        return;
      }

      try {
        const currentUser = await getCurrentUser();
        setUser(currentUser);
      } catch {
        logoutUser();
        setUser(null);
      } finally {
        setAuthChecking(false);
      }
    }

    restoreSession();
  }, []);

  useEffect(() => {
    function handleUnauthorized() {
      setUser(null);
      setDocuments([]);
      setAdminDocuments([]);
      setSearch("");
      setCategoryFilter("all");
      setPreviewDoc(null);
      setPreviewUrl(null);
      setError("Your session has expired. Please log in again.");
    }

    window.addEventListener(
      "cloudpilot:unauthorized",
      handleUnauthorized
    );

    return () => {
      window.removeEventListener(
        "cloudpilot:unauthorized",
        handleUnauthorized
      );
    };
  }, []);

  useEffect(() => {
    return () => {
      revokeDocumentPreview(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    if (user) {
      loadDocuments();
    }
  }, [user]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        closePreview();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // ------------------------------------
  // Document loading
  // ------------------------------------

  async function loadDocuments() {
    setLoading(true);
    setError("");

    try {
      // Fetch logged-in user's own documents.
      const personalFiles = await getDocuments();

      setDocuments(
        Array.isArray(personalFiles) ? personalFiles : []
      );

      // Fetch other users' documents only for admins.
      if (user?.role === "admin") {
        const response = await getAdminDocuments();

        // Backend response:
        // {
        //   total: 2,
        //   documents: [...]
        // }

        const otherUsersFiles = Array.isArray(response)
          ? response
          : Array.isArray(response?.documents)
            ? response.documents
            : [];

        setAdminDocuments(otherUsersFiles);
      } else {
        setAdminDocuments([]);
      }
    } catch (err) {
      console.error("Document loading error:", err);
      setError(err.message || "Could not load documents.");
    } finally {
      setLoading(false);
    }
  }

  function handleAuthenticated(authenticatedUser) {
    setUser(authenticatedUser);
    setDocuments([]);
    setAdminDocuments([]);
    setActivePage("Dashboard");
    setError("");
    setMessage("You are now signed in.");
  }

  function handleLogout() {
    logoutUser();

    setUser(null);
    setDocuments([]);
    setAdminDocuments([]);
    setSearch("");
    setCategoryFilter("all");
    setSortBy("newest");
    closePreview();
    setError("");
    setMessage("");
    setActivePage("Dashboard");
  }

  // ------------------------------------
  // Upload
  // ------------------------------------

  async function handleUpload(event) {
    const files = Array.from(event.target.files || []);

    if (!files.length) return;

    setUploading(true);
    setError("");
    setMessage("");

    try {
      for (const file of files) {
        await uploadDocument(file);
      }

      setMessage(
        `${files.length} file(s) uploaded successfully to My Documents.`
      );

      await loadDocuments();
    } catch (err) {
      setError(err.message || "Upload failed.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  // ------------------------------------
  // Preview
  // ------------------------------------

  async function handlePreview(doc) {
    closePreview();

    setPreviewDoc(doc);
    setPreviewLoading(true);
    setError("");
    setMessage("");

    try {
      const url = doc.adminView
        ? await getAdminDocumentPreview(doc.id)
        : await getDocumentPreview(doc.id);

      setPreviewUrl(url);
    } catch (err) {
      setPreviewDoc(null);
      setError(err.message || "Could not preview this document.");
    } finally {
      setPreviewLoading(false);
    }
  }

  function closePreview() {
    setPreviewDoc(null);
    setPreviewUrl(null);
    setPreviewLoading(false);
  }

  // ------------------------------------
  // Download
  // ------------------------------------

  async function handleDownload(doc) {
    setBusyId(doc.id);
    setError("");
    setMessage("");

    try {
      if (doc.adminView) {
        await downloadAdminDocument(doc.id, doc.filename);
      } else {
        await downloadDocument(doc.id, doc.filename);
      }

      setMessage(`${doc.filename} downloaded successfully.`);
    } catch (err) {
      setError(err.message || "Download failed.");
    } finally {
      setBusyId(null);
    }
  }

  // ------------------------------------
  // Delete
  // ------------------------------------

  async function handleDelete(doc) {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${doc.filename}?`
    );

    if (!confirmed) return;

    setBusyId(doc.id);
    setError("");
    setMessage("");

    try {
      if (doc.adminView) {
        await deleteAdminDocument(doc.id);

        setAdminDocuments((current) =>
          current.filter((item) => item.id !== doc.id)
        );
      } else {
        await deleteDocument(doc.id);

        setDocuments((current) =>
          current.filter((item) => item.id !== doc.id)
        );
      }

      if (previewDoc?.id === doc.id) {
        closePreview();
      }

      setMessage(`${doc.filename} deleted successfully.`);
    } catch (err) {
      setError(err.message || "Delete failed.");
    } finally {
      setBusyId(null);
    }
  }

  // ------------------------------------
  // Current document list
  // ------------------------------------

  const displayDocuments = useMemo(() => {
    if (isAdminDocumentsPage && isAdmin) {
      return adminDocuments.map((doc) => ({
        ...doc,
        adminView: true,
      }));
    }

    return documents.map((doc) => ({
      ...doc,
      adminView: false,
    }));
  }, [
    documents,
    adminDocuments,
    isAdminDocumentsPage,
    isAdmin,
  ]);

  const totalStorage = documents.reduce(
    (total, doc) => total + (doc.file_size || 0),
    0
  );

  const categoryStats = useMemo(() => {
    const stats = {
      pdf: { count: 0, size: 0 },
      image: { count: 0, size: 0 },
      document: { count: 0, size: 0 },
      other: { count: 0, size: 0 },
    };

    displayDocuments.forEach((doc) => {
      const category = getFileCategory(doc);

      stats[category].count += 1;
      stats[category].size += doc.file_size || 0;
    });

    return stats;
  }, [displayDocuments]);

  // ------------------------------------
  // Search, filter and sort
  // ------------------------------------

  const filteredDocuments = useMemo(() => {
    const searchTerm = search.trim().toLowerCase();

    let result = displayDocuments.filter((doc) => {
      const filename = (doc.filename || "").toLowerCase();
      const contentType = (doc.content_type || "").toLowerCase();

      const owner = (
        `${doc.owner_name || ""} ${doc.owner_email || ""}`
      ).toLowerCase();

      const matchesSearch =
        !searchTerm ||
        filename.includes(searchTerm) ||
        contentType.includes(searchTerm) ||
        owner.includes(searchTerm);

      const matchesCategory =
        categoryFilter === "all" ||
        getFileCategory(doc) === categoryFilter;

      return matchesSearch && matchesCategory;
    });

    result = [...result];

    result.sort((a, b) => {
      switch (sortBy) {
        case "oldest":
          return (
            new Date(a.created_at || 0) -
            new Date(b.created_at || 0)
          );

        case "largest":
          return (b.file_size || 0) - (a.file_size || 0);

        case "smallest":
          return (a.file_size || 0) - (b.file_size || 0);

        case "name-asc":
          return (a.filename || "").localeCompare(
            b.filename || ""
          );

        case "name-desc":
          return (b.filename || "").localeCompare(
            a.filename || ""
          );

        case "newest":
        default:
          return (
            new Date(b.created_at || 0) -
            new Date(a.created_at || 0)
          );
      }
    });

    return result;
  }, [
    displayDocuments,
    search,
    categoryFilter,
    sortBy,
  ]);

  // ------------------------------------
  // Navigation
  // ------------------------------------

  const navigation = [
    { label: "Dashboard", icon: LayoutDashboard },
    { label: "My Documents", icon: Files },
    { label: "Upload Files", icon: CloudUpload },
    ...(isAdmin
      ? [{ label: "Users' Documents", icon: Users }]
      : []),
  ];

  function changePage(page) {
    setActivePage(page);
    setSearch("");
    setCategoryFilter("all");
    setMobileMenu(false);
    setError("");
    setMessage("");
  }

  // ------------------------------------
  // Preview file type
  // ------------------------------------

  const previewFilename = previewDoc?.filename?.toLowerCase() || "";

  const isPdf =
    previewDoc?.content_type === "application/pdf" ||
    previewFilename.endsWith(".pdf");

  const isImage =
    previewDoc?.content_type?.startsWith("image/") ||
    /\.(png|jpe?g)$/i.test(previewFilename);

  // ------------------------------------
  // Loading and login screens
  // ------------------------------------

  if (authChecking) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          color: "#6558e8",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <Cloud size={38} />
          <p>Checking your CloudVault session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Auth onAuthenticated={handleAuthenticated} />;
  }

  // ------------------------------------
  // Dashboard
  // ------------------------------------

  const isUsersPage = activePage === "Users' Documents";

  const pageTitle = isUsersPage
    ? "Users' Documents"
    : activePage === "Upload Files"
      ? "Upload documents"
      : "Your Documents";

  const pageDescription = isUsersPage
    ? "Manage documents uploaded by other users."
    : "Files stored in your CloudPilot workspace.";

  return (
    <div className="app-layout">
      {mobileMenu && (
        <button
          className="mobile-overlay"
          onClick={() => setMobileMenu(false)}
          aria-label="Close menu"
        />
      )}

      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon">
            <Cloud size={23} />
          </div>

          <span>
            Cloud<span className="brand-light">Vault</span>
          </span>

          <button
            className="close-menu"
            onClick={() => setMobileMenu(false)}
            aria-label="Close menu"
          >
            <X />
          </button>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="navigation">
          {navigation.map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={`nav-item ${
                activePage === label ? "active" : ""
              }`}
              onClick={() => changePage(label)}
            >
              <Icon size={19} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          {isAdmin && (
            <div
              style={{
                padding: "10px 12px",
                marginBottom: "12px",
                background: "#eeecff",
                color: "#6558e8",
                borderRadius: "9px",
                display: "flex",
                alignItems: "center",
                gap: "9px",
                fontSize: "13px",
                fontWeight: 700,
              }}
            >
              <ShieldCheck size={18} />
              Administrator
            </div>
          )}

          <button className="nav-item">
            <Settings size={19} />
            <span>Settings</span>
          </button>

          <button className="nav-item">
            <HelpCircle size={19} />
            <span>Help & Support</span>
          </button>

          <div className="plan-card">
            <div className="plan-icon">
              <HardDrive size={18} />
            </div>

            <strong>Cloud Storage</strong>
            <p>CloudPilot workspace</p>

            <div className="plan-progress">
              <span
                style={{
                  width: `${Math.min(
                    (totalStorage / (100 * 1024 * 1024)) * 100,
                    100
                  )}%`,
                }}
              />
            </div>

            <small>{formatSize(totalStorage)} used</small>
          </div>

          <div className="profile">
            <div className="avatar">
              {user.full_name?.charAt(0).toUpperCase() || "U"}
            </div>

            <div style={{ minWidth: 0, flex: 1 }}>
              <strong>{user.full_name || "My Workspace"}</strong>
              <small>{user.email}</small>
              <small style={{ color: "#6558e8" }}>
                {isAdmin ? "Admin" : "User"}
              </small>
            </div>

            <button
              type="button"
              title="Logout"
              onClick={handleLogout}
              style={{
                border: "none",
                background: "transparent",
                cursor: "pointer",
                color: "inherit",
                padding: "6px",
              }}
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <button
            className="mobile-menu"
            onClick={() => setMobileMenu(true)}
            aria-label="Open menu"
          >
            <Menu />
          </button>

          <div className="breadcrumb">
            Workspace <span>/</span> <strong>{activePage}</strong>
          </div>

          <div className="topbar-actions">
            <button className="icon-button" aria-label="Notifications">
              <Bell size={19} />
            </button>

            <div className="top-avatar">
              {user.full_name?.charAt(0).toUpperCase() || "U"}
            </div>
          </div>
        </header>

        <section className="page-content">
          {/* Welcome section */}

          <div className="welcome-row">
            <div>
              <p className="eyebrow">
                {isUsersPage
                  ? "ADMIN WORKSPACE"
                  : "YOUR CLOUD WORKSPACE"}
              </p>

              <h1>
                {activePage === "Dashboard"
                  ? `Welcome, ${
                      user.full_name?.split(" ")[0] || "User"
                    } 👋`
                  : activePage}
              </h1>

              <p className="subtitle">
                {isUsersPage
                  ? "View and manage files uploaded by other users."
                  : "Manage your files and keep everything organized."}
              </p>
            </div>

            {!isUsersPage && (
              <label
                className={`primary-button ${
                  uploading ? "disabled-button" : ""
                }`}
              >
                {uploading ? (
                  <RefreshCw className="spin" size={18} />
                ) : (
                  <Plus size={18} />
                )}

                {uploading ? "Uploading..." : "Upload Files"}

                <input
                  type="file"
                  multiple
                  hidden
                  disabled={uploading}
                  onChange={handleUpload}
                />
              </label>
            )}
          </div>

          {/* Alerts */}

          {error && (
            <div className="alert error-alert">
              <AlertCircle size={18} />
              <span>{error}</span>
              <button onClick={() => setError("")}>×</button>
            </div>
          )}

          {message && (
            <div className="alert success-alert">
              <CheckCircle size={18} />
              <span>{message}</span>
              <button onClick={() => setMessage("")}>×</button>
            </div>
          )}

          {/* Statistics */}

          {!isUsersPage && (
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-top">
                  <span>Total Documents</span>
                  <div className="stat-icon purple">
                    <Files />
                  </div>
                </div>

                <h2>{documents.length}</h2>
                <p>Documents in your workspace</p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Storage Used</span>
                  <div className="stat-icon blue">
                    <HardDrive />
                  </div>
                </div>

                <h2>{formatSize(totalStorage)}</h2>
                <p>Based on document metadata</p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Cloud Status</span>
                  <div className="stat-icon green">
                    <Cloud />
                  </div>
                </div>

                <h2 className="status-text">
                  {loading
                    ? "Checking..."
                    : error
                      ? "Check API"
                      : "Connected"}
                </h2>

                <p>CloudPilot API · localhost:8001</p>
              </div>
            </div>
          )}

          {/* Storage analytics */}

          {!isUsersPage && (
            <div style={analyticsCardStyle}>
              <div style={analyticsHeaderStyle}>
                <div>
                  <h2 style={{ margin: 0, fontSize: "18px" }}>
                    Storage Overview
                  </h2>
                  <p style={mutedTextStyle}>
                    Your files organized by category
                  </p>
                </div>

                <div style={analyticsTotalStyle}>
                  <HardDrive size={18} />
                  <strong>{formatSize(totalStorage)}</strong>
                </div>
              </div>

              <div style={categoryGridStyle}>
                {categories.slice(1).map((category) => {
                  const stat = categoryStats[category.id];
                  const percentage =
                    totalStorage > 0
                      ? (stat.size / totalStorage) * 100
                      : 0;

                  const Icon = category.icon;

                  return (
                    <div key={category.id} style={categoryStatStyle}>
                      <div style={categoryStatTopStyle}>
                        <div style={categoryIconStyle}>
                          <Icon size={19} />
                        </div>

                        <span style={mutedTextStyle}>
                          {stat.count} files
                        </span>
                      </div>

                      <strong style={{ fontSize: "19px" }}>
                        {formatSize(stat.size)}
                      </strong>

                      <p style={categoryNameStyle}>
                        {category.label}
                      </p>

                      <div style={progressTrackStyle}>
                        <div
                          style={{
                            ...progressFillStyle,
                            width: `${percentage}%`,
                          }}
                        />
                      </div>

                      <small style={mutedTextStyle}>
                        {percentage.toFixed(1)}% of storage
                      </small>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Document heading */}

          <div className="section-heading">
            <div>
              <h2>{pageTitle}</h2>
              <p>{pageDescription}</p>
            </div>

            <button className="view-all" onClick={loadDocuments}>
              <RefreshCw size={15} />
              Refresh
            </button>
          </div>

          {/* Document browser */}

          <div className="documents-card">
            <div style={categoryTabsStyle}>
              {categories.map((category) => {
                const Icon = category.icon;

                const count =
                  category.id === "all"
                    ? displayDocuments.length
                    : categoryStats[category.id].count;

                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => setCategoryFilter(category.id)}
                    style={{
                      ...categoryTabStyle,
                      ...(categoryFilter === category.id
                        ? activeCategoryTabStyle
                        : {}),
                    }}
                  >
                    <Icon size={17} />
                    <span>{category.label}</span>
                    <span
                      style={{
                        ...categoryCountStyle,
                        ...(categoryFilter === category.id
                          ? activeCategoryCountStyle
                          : {}),
                      }}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search and sorting */}

            <div className="table-toolbar" style={toolbarStyle}>
              <div className="search-box">
                <Search size={18} />

                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={
                    isUsersPage
                      ? "Search filename or owner..."
                      : "Search filename or file type..."
                  }
                />

                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    style={clearSearchStyle}
                    title="Clear search"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              <div style={sortContainerStyle}>
                <Filter size={17} />

                <select
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value)}
                  style={sortSelectStyle}
                  aria-label="Sort documents"
                >
                  {sortOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>

                <ArrowUpDown size={16} />
              </div>

              <span className="document-count">
                {filteredDocuments.length} of {displayDocuments.length} files
              </span>
            </div>

            {/* Table */}

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>NAME</th>
                    {isUsersPage && <th>OWNER</th>}
                    <th>CATEGORY</th>
                    <th>FILE SIZE</th>
                    <th>DATE ADDED</th>
                    <th>ACTION</th>
                  </tr>
                </thead>

                <tbody>
                  {loading ? (
                    <tr>
                      <td
                        colSpan={isUsersPage ? 6 : 5}
                        className="empty-state"
                      >
                        <RefreshCw
                          size={19}
                          className="spin"
                          style={{ verticalAlign: "middle" }}
                        />
                        {" "}Loading documents...
                      </td>
                    </tr>
                  ) : filteredDocuments.length === 0 ? (
                    <tr>
                      <td
                        colSpan={isUsersPage ? 6 : 5}
                        className="empty-state"
                      >
                        {displayDocuments.length === 0
                          ? isUsersPage
                            ? "No documents uploaded by other users yet."
                            : "No documents yet. Upload a file to get started."
                          : search
                            ? "No documents match your search."
                            : categoryFilter === "all"
                              ? "No documents found."
                              : `No ${getCategoryLabel(categoryFilter).toLowerCase()} files found.`}

                        <div style={{ marginTop: "8px" }}>
                          {(search || categoryFilter !== "all") && (
                            <button
                              type="button"
                              onClick={() => {
                                setSearch("");
                                setCategoryFilter("all");
                              }}
                              style={resetFilterStyle}
                            >
                              Clear filters
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredDocuments.map((doc) => (
                      <tr key={doc.id}>
                        <td>
                          <div className="file-name">
                            <FileIcon
                              contentType={doc.content_type}
                              filename={doc.filename}
                            />

                            <strong>{doc.filename}</strong>
                          </div>
                        </td>

                        {isUsersPage && (
                          <td>
                            <div
                              style={{
                                display: "flex",
                                flexDirection: "column",
                              }}
                            >
                              <strong>
                                {doc.owner_name || "Unknown user"}
                              </strong>

                              <small style={{ color: "#85899b" }}>
                                {doc.owner_email || "No email available"}
                              </small>
                            </div>
                          </td>
                        )}

                        <td>
                          <span className="type-badge">
                            {getCategoryLabel(getFileCategory(doc))}
                          </span>

                          <small
                            style={{
                              display: "block",
                              color: "#8b90a3",
                              marginTop: "4px",
                            }}
                          >
                            {getFileExtension(doc.filename).toUpperCase() || "FILE"}
                          </small>
                        </td>

                        <td>{formatSize(doc.file_size)}</td>
                        <td>{formatDate(doc.created_at)}</td>

                        <td>
                          <div className="action-buttons">
                            <button
                              className="row-action"
                              title="Preview"
                              disabled={busyId === doc.id}
                              onClick={() => handlePreview(doc)}
                            >
                              <Eye size={17} />
                            </button>

                            <button
                              className="row-action"
                              title="Download"
                              disabled={busyId === doc.id}
                              onClick={() => handleDownload(doc)}
                            >
                              <Download size={17} />
                            </button>

                            <button
                              className="row-action delete-action"
                              title="Delete"
                              disabled={busyId === doc.id}
                              onClick={() => handleDelete(doc)}
                            >
                              <Trash2 size={17} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Upload banner */}

          {!isUsersPage && (
            <div className="upload-banner">
              <div className="upload-banner-icon">
                <CloudUpload size={27} />
              </div>

              <div>
                <h3>Keep your files in one place</h3>
                <p>
                  Upload documents directly to your personal cloud storage.
                </p>
              </div>

              <label className="secondary-button">
                Choose files

                <input
                  type="file"
                  multiple
                  hidden
                  disabled={uploading}
                  onChange={handleUpload}
                />
              </label>
            </div>
          )}

          <footer>
            © 2026 CloudVault · Powered by CloudPilot
          </footer>
        </section>
      </main>

      {/* Preview modal */}

      {previewDoc && (
        <div
          onClick={closePreview}
          style={modalOverlayStyle}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            style={modalContentStyle}
          >
            <div style={modalHeaderStyle}>
              <div style={modalTitleStyle}>
                <FileText size={20} color="#6558e8" />

                <strong>{previewDoc.filename}</strong>
              </div>

              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  onClick={() => handleDownload(previewDoc)}
                  style={previewButtonStyle}
                >
                  <Download size={18} />
                  <span>Download</span>
                </button>

                <button
                  type="button"
                  onClick={closePreview}
                  style={previewButtonStyle}
                >
                  <X size={19} />
                </button>
              </div>
            </div>

            <div style={previewBodyStyle}>
              {previewLoading ? (
                <div style={{ textAlign: "center", color: "#6558e8" }}>
                  <RefreshCw className="spin" size={30} />
                  <p>Loading document preview...</p>
                </div>
              ) : previewUrl && isPdf ? (
                <iframe
                  src={previewUrl}
                  title={`Preview of ${previewDoc.filename}`}
                  style={{
                    width: "100%",
                    height: "100%",
                    minHeight: "400px",
                    border: "none",
                    background: "#ffffff",
                  }}
                />
              ) : previewUrl && isImage ? (
                <img
                  src={previewUrl}
                  alt={previewDoc.filename}
                  style={{
                    maxWidth: "100%",
                    maxHeight: "100%",
                    objectFit: "contain",
                  }}
                />
              ) : (
                <div style={{ textAlign: "center", color: "#555b70" }}>
                  <FileText size={48} />
                  <h3>Preview not available</h3>
                  <p>
                    This file type cannot be previewed in the browser.
                    You can download it instead.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ------------------------------------
// Shared styles
// ------------------------------------

const analyticsCardStyle = {
  background: "#ffffff",
  border: "1px solid #e9eaf1",
  borderRadius: "14px",
  padding: "22px",
  marginBottom: "30px",
};

const analyticsHeaderStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "15px",
  flexWrap: "wrap",
  marginBottom: "22px",
};

const mutedTextStyle = {
  color: "#85899b",
  fontSize: "13px",
  margin: "6px 0 0",
};

const analyticsTotalStyle = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  color: "#6558e8",
};

const categoryGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(155px, 1fr))",
  gap: "14px",
};

const categoryStatStyle = {
  background: "#f8f9fc",
  border: "1px solid #eef0f5",
  borderRadius: "11px",
  padding: "15px",
  minWidth: 0,
};

const categoryStatTopStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "8px",
  marginBottom: "13px",
};

const categoryIconStyle = {
  width: "34px",
  height: "34px",
  borderRadius: "9px",
  background: "#eeecff",
  color: "#6558e8",
  display: "grid",
  placeItems: "center",
};

const categoryNameStyle = {
  color: "#53586b",
  fontSize: "13px",
  margin: "5px 0 12px",
};

const progressTrackStyle = {
  height: "6px",
  background: "#e8eaf1",
  borderRadius: "10px",
  overflow: "hidden",
  marginBottom: "7px",
};

const progressFillStyle = {
  height: "100%",
  background: "#6558e8",
  borderRadius: "10px",
  transition: "width 0.3s ease",
};

const categoryTabsStyle = {
  display: "flex",
  gap: "8px",
  padding: "16px 18px 12px",
  overflowX: "auto",
  borderBottom: "1px solid #eef0f5",
};

const categoryTabStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: "7px",
  padding: "9px 12px",
  border: "1px solid transparent",
  borderRadius: "8px",
  background: "transparent",
  color: "#686d80",
  cursor: "pointer",
  fontSize: "13px",
  fontWeight: 600,
  whiteSpace: "nowrap",
};

const activeCategoryTabStyle = {
  background: "#eeecff",
  borderColor: "#dedaff",
  color: "#6558e8",
};

const categoryCountStyle = {
  background: "#f0f1f5",
  color: "#777c8d",
  padding: "2px 7px",
  borderRadius: "20px",
  fontSize: "11px",
};

const activeCategoryCountStyle = {
  background: "#6558e8",
  color: "#ffffff",
};

const toolbarStyle = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  flexWrap: "wrap",
};

const sortContainerStyle = {
  display: "flex",
  alignItems: "center",
  gap: "7px",
  padding: "8px 10px",
  border: "1px solid #e6e8ef",
  borderRadius: "8px",
  color: "#686d80",
};

const sortSelectStyle = {
  border: "none",
  outline: "none",
  background: "transparent",
  color: "#41465a",
  fontSize: "13px",
  cursor: "pointer",
  maxWidth: "145px",
};

const clearSearchStyle = {
  border: "none",
  background: "transparent",
  color: "#85899b",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
};

const resetFilterStyle = {
  border: "none",
  background: "transparent",
  color: "#6558e8",
  cursor: "pointer",
  fontWeight: 600,
};

const previewButtonStyle = {
  border: "1px solid #e1e4ec",
  background: "#ffffff",
  color: "#30354a",
  borderRadius: "8px",
  padding: "9px 12px",
  display: "flex",
  alignItems: "center",
  gap: "7px",
  cursor: "pointer",
};

const modalOverlayStyle = {
  position: "fixed",
  inset: 0,
  zIndex: 1000,
  background: "rgba(10, 15, 30, 0.78)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "20px",
};

const modalContentStyle = {
  width: "min(100%, 1050px)",
  height: "min(90vh, 800px)",
  background: "#ffffff",
  borderRadius: "14px",
  display: "flex",
  flexDirection: "column",
  overflow: "hidden",
  boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
};

const modalHeaderStyle = {
  minHeight: "64px",
  padding: "12px 18px",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "12px",
  borderBottom: "1px solid #e5e7eb",
};

const modalTitleStyle = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  minWidth: 0,
  color: "#20243a",
  overflow: "hidden",
};

const previewBodyStyle = {
  flex: 1,
  minHeight: 0,
  overflow: "auto",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  background: "#f1f3f8",
  padding: "12px",
};

export default App;
