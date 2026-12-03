import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  Boxes,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Database,
  FileCheck,
  FileText,
  GitBranch,
  LayoutDashboard,
  LogIn,
  LogOut,
  Network,
  Package,
  RefreshCw,
  Search,
  ShieldCheck,
  Truck,
  Upload,
  Workflow,
  X
} from "lucide-react";

import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

const navigation = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, group: "WORKSPACE" },
  { id: "products", label: "Product Data", icon: Package, group: "WORKSPACE" },
  { id: "mapping", label: "Data Mapping", icon: GitBranch, group: "DATA INTEROPERABILITY" },
  { id: "reviews", label: "Mapping Review", icon: FileCheck, group: "DATA INTEROPERABILITY" },
  { id: "ontology", label: "Ontology Explorer", icon: Network, group: "DATA INTEROPERABILITY" },
  { id: "suppliers", label: "Suppliers", icon: Truck, group: "ECOSYSTEM" },
  { id: "audit", label: "Audit History", icon: ShieldCheck, group: "ECOSYSTEM" }
];

function readHeaders(csvText) {
  const firstLine = csvText.split(/\r?\n/)[0] || "";
  const headers = [];
  let value = "";
  let insideQuotes = false;

  for (let i = 0; i < firstLine.length; i += 1) {
    const character = firstLine[i];

    if (character === '"' && firstLine[i + 1] === '"' && insideQuotes) {
      value += '"';
      i += 1;
    } else if (character === '"') {
      insideQuotes = !insideQuotes;
    } else if (character === "," && !insideQuotes) {
      headers.push(value.trim());
      value = "";
    } else {
      value += character;
    }
  }

  headers.push(value.trim());
  return headers.filter(Boolean);
}

function App() {
  const [page, setPage] = useState("dashboard");
  const [apiStatus, setApiStatus] = useState("checking");
  const [ontologyInfo, setOntologyInfo] = useState(null);
  const [productModel, setProductModel] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [token, setToken] = useState(() => sessionStorage.getItem("npi_token") || "");
  const [user, setUser] = useState(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [sourceSystem, setSourceSystem] = useState("");
  const [csvFile, setCsvFile] = useState(null);
  const [ontologyQuery, setOntologyQuery] = useState("");
  const [ontologyTerms, setOntologyTerms] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  function notify(message, type = "success") {
    setNotice({ message, type });
    window.setTimeout(() => setNotice(null), 4500);
  }

  async function apiRequest(path, options = {}) {
    const headers = { ...(options.headers || {}) };

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers
    });

    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
      ? await response.json()
      : await response.text();

    if (!response.ok) {
      const detail = typeof data === "object" ? data.detail : data;
      throw new Error(detail || `Request failed (${response.status})`);
    }

    return data;
  }

  async function loadOverview() {
    try {
      const info = await apiRequest("/api/ontology/info");
      setOntologyInfo(info);
      setApiStatus("online");
    } catch {
      setApiStatus("offline");
    }

    try {
      const model = await apiRequest("/api/npi/model");
      setProductModel(model);
    } catch {
      setProductModel(null);
    }
  }

  async function loadProtectedData() {
    if (!token) return;

    try {
      const [suggestionData, reviewData] = await Promise.all([
        apiRequest("/api/mappings/suggestions"),
        apiRequest("/api/mappings/reviews")
      ]);

      setSuggestions(
        Array.isArray(suggestionData)
          ? suggestionData
          : suggestionData.suggestions || []
      );

      setReviews(
        Array.isArray(reviewData)
          ? reviewData
          : reviewData.reviews || []
      );
    } catch (error) {
      notify(error.message, "error");
    }
  }

  useEffect(() => {
    loadOverview();
  }, []);

  useEffect(() => {
    if (token) {
      sessionStorage.setItem("npi_token", token);
      apiRequest("/api/auth/me")
        .then(setUser)
        .catch(() => {
          setToken("");
          sessionStorage.removeItem("npi_token");
          setUser(null);
        });
    } else {
      sessionStorage.removeItem("npi_token");
      setUser(null);
    }
  }, [token]);

  useEffect(() => {
    if (token && (page === "reviews" || page === "audit")) {
      loadProtectedData();
    }
  }, [page, token]);

  async function login(event) {
    event.preventDefault();
    setBusy(true);

    try {
      const body = new URLSearchParams();
      body.append("username", username);
      body.append("password", password);

      const response = await fetch(`${API_URL}/api/auth/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Login failed");
      }

      setToken(data.access_token);
      setPassword("");
      notify("Successfully signed in");
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    setToken("");
    setUser(null);
    sessionStorage.removeItem("npi_token");
    notify("You have been signed out");
  }

  async function createSuggestions(event) {
    event.preventDefault();

    if (!csvFile || !sourceSystem.trim()) {
      notify("Enter a source system and select a CSV file", "error");
      return;
    }

    setBusy(true);

    try {
      const text = await csvFile.text();
      const columns = readHeaders(text);

      if (!columns.length) {
        throw new Error("No column headers were found in the CSV file");
      }

      const result = await apiRequest("/api/mappings/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source_system: sourceSystem.trim(),
          source_columns: columns
        })
      });

      const newSuggestions = Array.isArray(result)
        ? result
        : result.suggestions || [];

      if (newSuggestions.length) {
        setSuggestions((current) => [...newSuggestions, ...current]);
      }

      notify(
        `Mapping request submitted for ${columns.length} source columns`
      );
      setCsvFile(null);
      event.target.reset();
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function reviewSuggestion(suggestion, decision) {
    if (!token) {
      notify("Sign in to review mapping suggestions", "error");
      return;
    }

    setBusy(true);

    try {
      await apiRequest("/api/mappings/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          suggestion_id: suggestion.id,
          decision,
          selected_target:
            decision === "approved" ? suggestion.suggested_target : null,
          notes: null
        })
      });

      notify(`Mapping ${decision}`);
      await loadProtectedData();
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setBusy(false);
    }
  }

  async function searchOntology(event) {
    event.preventDefault();

    if (!ontologyQuery.trim()) return;

    setBusy(true);

    try {
      const result = await apiRequest(
        `/api/ontology/terms?q=${encodeURIComponent(ontologyQuery.trim())}`
      );
      setOntologyTerms(result);
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setBusy(false);
    }
  }

  const pendingCount = suggestions.filter(
    (item) => item.status === "needs_review" || item.status === "suggested"
  ).length;

  function PageHeading({ eyebrow, title, description, action }) {
    return (
      <div className="page-heading">
        <div>
          <div className="eyebrow">{eyebrow}</div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        {action}
      </div>
    );
  }

  function MetricCard({ icon: Icon, label, value, detail, tone = "blue" }) {
    return (
      <article className="metric-card">
        <div className={`metric-icon ${tone}`}><Icon size={20} /></div>
        <div className="metric-content">
          <span>{label}</span>
          <strong>{value}</strong>
          <small>{detail}</small>
        </div>
        <ArrowUpRight className="metric-arrow" size={17} />
      </article>
    );
  }

  function StatusPill({ status }) {
    const normalized = String(status || "unknown").toLowerCase();
    const label = normalized.replaceAll("_", " ");
    return <span className={`status-pill ${normalized}`}>{label}</span>;
  }

  function Dashboard() {
    return (
      <>
        <PageHeading
          eyebrow="OVERVIEW"
          title="Manufacturing data hub"
          description="A unified view of product information and data interoperability across the NPI ecosystem."
          action={
            <button className="secondary-button" onClick={loadOverview}>
              <RefreshCw size={16} /> Refresh data
            </button>
          }
        />

        <section className="welcome-panel">
          <div className="welcome-copy">
            <span className="welcome-tag"><Activity size={14} /> NPI ECOSYSTEM</span>
            <h2>One product definition.<br />Connected manufacturing data.</h2>
            <p>
              NPI Connect brings product, process, quality and supplier
              information together through a shared semantic foundation.
            </p>
            <button className="welcome-button" onClick={() => setPage("mapping")}>
              Explore data mapping <ChevronRight size={17} />
            </button>
          </div>
          <div className="hub-graphic" aria-label="NPI connected manufacturing domains">
            <div className="hub-line line-one" />
            <div className="hub-line line-two" />
            <div className="hub-line line-three" />
            <div className="hub-line line-four" />
            <div className="hub-node hub-center"><Network size={27} /><b>NPI</b></div>
            <div className="hub-node node-assembly"><Boxes size={19} /><span>Assembly</span></div>
            <div className="hub-node node-molding"><Workflow size={19} /><span>Molding</span></div>
            <div className="hub-node node-quality"><ShieldCheck size={19} /><span>Quality</span></div>
            <div className="hub-node node-supplier"><Truck size={19} /><span>Suppliers</span></div>
          </div>
        </section>

        <div className="section-title-row">
          <div>
            <h2>Platform overview</h2>
            <p>Live information retrieved from the NPI backend where available</p>
          </div>
          <span className={`connection-label ${apiStatus}`}>
            <span /> API {apiStatus}
          </span>
        </div>

        <section className="metrics-grid">
          <MetricCard
            icon={Network}
            label="Ontology triples"
            value={ontologyInfo?.triple_count ?? "—"}
            detail={ontologyInfo ? "Loaded from ontology API" : "Awaiting backend"}
          />
          <MetricCard
            icon={GitBranch}
            label="Mapping suggestions"
            value={suggestions.length || "—"}
            detail={token ? "Retrieved from mapping API" : "Sign in to view"}
            tone="teal"
          />
          <MetricCard
            icon={Clock3}
            label="Awaiting review"
            value={token ? pendingCount : "—"}
            detail={token ? "Based on current suggestions" : "Sign in to view"}
            tone="amber"
          />
          <MetricCard
            icon={ShieldCheck}
            label="Reviewed records"
            value={token ? reviews.length : "—"}
            detail={token ? "Retrieved from review API" : "Sign in to view"}
            tone="purple"
          />
        </section>

        <section className="dashboard-grid">
          <article className="content-card ecosystem-card">
            <div className="card-heading">
              <div><h2>Connected domains</h2><p>Manufacturing information landscape</p></div>
              <span className="subtle-label">CONCEPTUAL MODEL</span>
            </div>
            <div className="domain-list">
              {[
                ["Assembly", "Product assembly and component relationships", Boxes],
                ["Molding", "Materials, tooling and process parameters", Workflow],
                ["Packaging", "Packaging specifications and configurations", Package],
                ["Quality", "Requirements, inspection and validation", ShieldCheck],
                ["Engineering", "Revisions and engineering changes", GitBranch],
                ["Suppliers", "External component and material data", Truck]
              ].map(([name, description, Icon]) => (
                <div className="domain-row" key={name}>
                  <div className="domain-icon"><Icon size={18} /></div>
                  <div><strong>{name}</strong><span>{description}</span></div>
                  <ChevronRight size={16} />
                </div>
              ))}
            </div>
          </article>

          <article className="content-card system-card">
            <div className="card-heading">
              <div><h2>Platform services</h2><p>Backend service availability</p></div>
            </div>
            <div className="service-row">
              <div className="service-icon"><Database size={18} /></div>
              <div><strong>NPI API</strong><span>Product data endpoints</span></div>
              <StatusPill status={apiStatus === "online" ? "available" : apiStatus} />
            </div>
            <div className="service-row">
              <div className="service-icon"><Network size={18} /></div>
              <div><strong>Semantic ontology</strong><span>{ontologyInfo?.format || "RDF / OWL / SKOS"}</span></div>
              <StatusPill status={ontologyInfo?.status || "unknown"} />
            </div>
            <div className="service-row">
              <div className="service-icon"><GitBranch size={18} /></div>
              <div><strong>Mapping engine</strong><span>Schema matching service</span></div>
              <StatusPill status="configured" />
            </div>
            <div className="system-note">
              <AlertCircle size={16} />
              Mapping and review figures appear after authentication.
            </div>
          </article>
        </section>
      </>
    );
  }

  function MappingPage() {
    return (
      <>
        <PageHeading
          eyebrow="DATA INTEROPERABILITY"
          title="Automatic data mapping"
          description="Upload a supplier or manufacturing CSV to identify source columns and generate NPI mapping suggestions."
        />
        <section className="content-card mapping-intro">
          <div className="large-icon"><GitBranch size={25} /></div>
          <div>
            <h2>Map external data to the NPI information model</h2>
            <p>
              The mapping engine compares source column names against known
              NPI fields, aliases and semantic terminology. Suggestions are
              not automatically approved.
            </p>
          </div>
        </section>

        <section className="content-card form-card">
          <div className="card-heading">
            <div><h2>New mapping request</h2><p>Only the CSV column headers are submitted for this demonstration</p></div>
            <span className="step-number">01 / INPUT</span>
          </div>
          <form onSubmit={createSuggestions}>
            <label htmlFor="source-system">Source system or supplier name</label>
            <input
              id="source-system"
              value={sourceSystem}
              onChange={(event) => setSourceSystem(event.target.value)}
              placeholder="e.g. Supplier ERP – Component Master"
              required
            />
            <label htmlFor="csv-file">CSV file</label>
            <div className="upload-zone">
              <Upload size={25} />
              <strong>{csvFile ? csvFile.name : "Choose a CSV file"}</strong>
              <span>{csvFile ? "File selected" : "Select a file from your computer"}</span>
              <input
                id="csv-file"
                type="file"
                accept=".csv,text/csv"
                onChange={(event) => setCsvFile(event.target.files?.[0] || null)}
              />
            </div>
            <div className="form-footer">
              <span><ShieldCheck size={15} /> Header names only are sent to the mapping API</span>
              <button className="primary-button" type="submit" disabled={busy}>
                {busy ? "Processing..." : "Generate suggestions"}
                <ArrowUpRight size={16} />
              </button>
            </div>
          </form>
        </section>

        <section className="content-card process-card">
          <div className="card-heading"><div><h2>Mapping workflow</h2><p>Human-reviewed semantic interoperability</p></div></div>
          <div className="process-steps">
            <div><span>1</span><strong>Source data</strong><small>Supplier CSV headers</small></div>
            <ChevronRight />
            <div><span>2</span><strong>Semantic matching</strong><small>Aliases and ontology</small></div>
            <ChevronRight />
            <div><span>3</span><strong>Review</strong><small>Human decision</small></div>
            <ChevronRight />
            <div><span>4</span><strong>NPI mapping</strong><small>Approved target fields</small></div>
          </div>
        </section>
      </>
    );
  }

  function ReviewsPage() {
    return (
      <>
        <PageHeading
          eyebrow="GOVERNANCE"
          title="Mapping review"
          description="Inspect generated mapping suggestions and record an explicit approval or rejection."
          action={<button className="secondary-button" onClick={loadProtectedData}><RefreshCw size={16} /> Refresh</button>}
        />
          {!token ? (
            <LoginPanel />
          ) : (
          <section className="content-card">
            <div className="card-heading">
              <div><h2>Suggestions awaiting review</h2><p>{suggestions.length} records retrieved from the backend</p></div>
              <StatusPill status="human review required" />
            </div>
            {suggestions.length === 0 ? (
              <div className="empty-state"><FileCheck size={30} /><strong>No mapping suggestions found</strong><span>Generate suggestions from the Data Mapping page first.</span></div>
            ) : (
              <div className="suggestion-list">
                {suggestions.map((item) => (
                  <article className="suggestion-row" key={item.id}>
                    <div className="suggestion-main">
                      <div className="suggestion-source">{item.source_system || "Source"} <span>/</span> {item.source_field}</div>
                      <div className="suggestion-target"><ArrowUpRight size={15} /> {item.suggested_target || "No suggested target"}</div>
                      <div className="suggestion-meta">
                        <span>Confidence: {typeof item.confidence === "number" ? `${Math.round(item.confidence * (item.confidence <= 1 ? 100 : 1))}%` : "Not provided"}</span>
                        {item.matched_alias && <span>Matched alias: {item.matched_alias}</span>}
                      </div>
                    </div>
                    <div className="suggestion-actions">
                      <StatusPill status={item.status} />
                      <button className="approve-button" disabled={busy} onClick={() => reviewSuggestion(item, "approved")}><Check size={15} /> Approve</button>
                      <button className="reject-button" disabled={busy} onClick={() => reviewSuggestion(item, "rejected")}><X size={15} /> Reject</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </>
    );
  }

  function OntologyPage() {
    return (
      <>
        <PageHeading
          eyebrow="SEMANTIC FOUNDATION"
          title="Ontology explorer"
          description="Explore the shared manufacturing vocabulary that supports consistent interpretation of NPI data."
        />
        <section className="metrics-grid ontology-metrics">
          <MetricCard icon={Network} label="Ontology" value={ontologyInfo?.name || "NPI"} detail="Semantic model" />
          <MetricCard icon={Database} label="Triples" value={ontologyInfo?.triple_count ?? "—"} detail="Loaded from backend" tone="teal" />
          <MetricCard icon={FileText} label="Format" value={ontologyInfo?.format || "RDF / OWL / SKOS"} detail="Knowledge representation" tone="purple" />
        </section>
        <section className="content-card form-card">
          <div className="card-heading"><div><h2>Search manufacturing terminology</h2><p>Find terms and aliases in the NPI ontology</p></div></div>
          <form className="search-form" onSubmit={searchOntology}>
            <div className="search-input"><Search size={18} /><input value={ontologyQuery} onChange={(event) => setOntologyQuery(event.target.value)} placeholder="Search e.g. component, part, material..." /></div>
            <button className="primary-button" disabled={busy}>Search terms</button>
          </form>
          {ontologyTerms && <pre className="data-output">{JSON.stringify(ontologyTerms, null, 2)}</pre>}
        </section>
        <section className="content-card">
          <div className="card-heading"><div><h2>Ontology principles</h2><p>How terminology is harmonized across organizations</p></div></div>
          <div className="principle-grid">
            <div><Network /><strong>Shared concepts</strong><span>Common NPI concepts represent product and manufacturing information.</span></div>
            <div><GitBranch /><strong>Aliases and synonyms</strong><span>Different source terms can be connected to the same semantic concept.</span></div>
            <div><ShieldCheck /><strong>Traceable decisions</strong><span>Suggested mappings remain subject to review and approval.</span></div>
          </div>
        </section>
      </>
    );
  }

  function ProductsPage() {
    return (
      <>
        <PageHeading
          eyebrow="PRODUCT LIFECYCLE"
          title="Product data"
          description="The NPI information model provides a shared structure for product definitions and manufacturing data."
        />
        <section className="content-card">
          <div className="card-heading"><div><h2>NPI product information model</h2><p>Response from GET /api/npi/model</p></div><StatusPill status={productModel ? "available" : "unavailable"} /></div>
          {productModel ? (
            <pre className="data-output">{JSON.stringify(productModel, null, 2)}</pre>
          ) : (
            <div className="empty-state"><Package size={30} /><strong>Model information is not available</strong><span>Check that the backend is running and the NPI endpoint is available.</span></div>
          )}
        </section>
        <div className="info-banner"><AlertCircle size={17} /><span>This view displays the current model endpoint. Product records are not presented as live records unless the backend provides them.</span></div>
      </>
    );
  }

  function SuppliersPage() {
    return (
      <>
        <PageHeading eyebrow="EXTERNAL ECOSYSTEM" title="Supplier connectivity" description="A structured approach to exchanging component, material and process information with external partners." />
        <section className="content-card">
          <div className="empty-state"><Truck size={32} /><strong>Supplier workspace</strong><span>Supplier master-data management and partner-specific connectors are planned for a future integration stage.</span></div>
        </section>
      </>
    );
  }

  function AuditPage() {
    return (
      <>
        <PageHeading eyebrow="GOVERNANCE" title="Audit history" description="Review recorded mapping decisions and the associated reviewer information." action={<button className="secondary-button" onClick={loadProtectedData}><RefreshCw size={16} /> Refresh</button>} />
        {!token ? <LoginPanel /> : (
          <section className="content-card">
            <div className="card-heading"><div><h2>Recorded reviews</h2><p>{reviews.length} records retrieved from the backend</p></div></div>
            {reviews.length === 0 ? (
              <div className="empty-state"><Clock3 size={30} /><strong>No review history available</strong><span>Approved and rejected mapping decisions will appear here.</span></div>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead><tr><th>Suggestion</th><th>Decision</th><th>Selected target</th><th>Reviewer</th><th>Reviewed at</th></tr></thead>
                  <tbody>
                    {reviews.map((item) => (
                      <tr key={item.id}>
                        <td>#{item.suggestion_id}</td>
                        <td><StatusPill status={item.decision} /></td>
                        <td>{item.selected_target || "—"}</td>
                        <td>{item.reviewer || "—"}</td>
                        <td>{item.reviewed_at ? new Date(item.reviewed_at).toLocaleString() : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </>
    );
  }

  function LoginPanel() {
    return (
      <section className="content-card login-card">
        <div className="large-icon"><ShieldCheck size={25} /></div>
        <h2>Sign in to access governed data</h2>
        <p>Mapping review and audit history require an authenticated NPI account.</p>
        <form onSubmit={login}>
          <label htmlFor="username">Username</label>
          <input id="username" value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" required />
          <label htmlFor="password">Password</label>
          <input id="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
          <button className="primary-button" type="submit" disabled={busy}><LogIn size={16} /> {busy ? "Signing in..." : "Sign in"}</button>
        </form>
      </section>
    );
  }

  const currentPage = navigation.find((item) => item.id === page);
  const pageComponents = {
    dashboard: Dashboard,
    products: ProductsPage,
    mapping: MappingPage,
    reviews: ReviewsPage,
    ontology: OntologyPage,
    suppliers: SuppliersPage,
    audit: AuditPage
  };

  const ActivePage = pageComponents[page] || Dashboard;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark"><Network size={23} /></div>
          <div><strong>NPI CONNECT</strong><span>MANUFACTURING DATA HUB</span></div>
        </div>

        <div className="workspace-switcher">
          <div className="workspace-avatar">N</div>
          <div><strong>NPI Workspace</strong><span>Interoperability project</span></div>
          <ChevronRight size={15} />
        </div>

        {["WORKSPACE", "DATA INTEROPERABILITY", "ECOSYSTEM"].map((group) => (
          <div className="nav-group" key={group}>
            <div className="nav-label">{group}</div>
            {navigation.filter((item) => item.group === group).map((item) => {
              const Icon = item.icon;
              return (
                <button key={item.id} className={`nav-item ${page === item.id ? "active" : ""}`} onClick={() => setPage(item.id)}>
                  <Icon size={18} />
                  <span>{item.label}</span>
                  {item.id === "reviews" && pendingCount > 0 && <em>{pendingCount}</em>}
                </button>
              );
            })}
          </div>
        ))}

        <div className="sidebar-bottom">
          <div className="sidebar-status"><span className={apiStatus} /> API {apiStatus}</div>
          <div className="sidebar-user">
            <div className="user-avatar">{user?.username?.slice(0, 1).toUpperCase() || "G"}</div>
            <div><strong>{user?.username || "Guest user"}</strong><span>{user?.role || "Read-only access"}</span></div>
            {token && <button className="icon-button" title="Sign out" onClick={logout}><LogOut size={16} /></button>}
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><ChevronRight size={14} /><strong>{currentPage?.label || "Dashboard"}</strong></div>
          <div className="topbar-actions">
            <span className={`topbar-connection ${apiStatus}`}><span /> {apiStatus === "online" ? "System connected" : apiStatus === "checking" ? "Connecting..." : "API unavailable"}</span>
            {!token && <button className="topbar-login" onClick={() => setPage("reviews")}><LogIn size={15} /> Sign in</button>}
            {token && <span className="signed-in"><CheckCircle2 size={15} /> Signed in</span>}
          </div>
        </header>

        <div className="page-content">
          <ActivePage />
          <footer className="app-footer">
            <span>NPI CONNECT <span className="footer-dot">•</span> Manufacturing Data Interoperability</span>
            <span>Demonstration environment</span>
          </footer>
        </div>
      </main>

      {notice && (
        <div className={`toast ${notice.type}`}>
          {notice.type === "error" ? <AlertCircle size={17} /> : <CheckCircle2 size={17} />}
          {notice.message}
          <button onClick={() => setNotice(null)}><X size={15} /></button>
        </div>
      )}
    </div>
  );
}

export default App;


