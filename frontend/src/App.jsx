import { useState } from "react";
import {
  Database,
  Upload,
  Share2,
  CheckCircle,
  Network,
  FileCheck,
  Building2
} from "lucide-react";

import "./App.css";

function App() {
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  async function harmonize() {
    if (!file) {
      alert("Please select a CSV file");
      return;
    }

    setLoading(true);

    const form = new FormData();
    form.append("file", file);

    try {
      const API_URL = import.meta.env.VITE_API_URL || "";

      const response = await fetch(
        `${API_URL}/api/harmonize`,
        {
          method: "POST",
          body: form
        }
      );

      if (!response.ok) {
        throw new Error("Harmonization failed");
      }

      const data = await response.json();
      setResult(data);

    } catch (error) {
      alert("Could not connect to the API: " + error.message);

    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <header>
        <div className="brand">
          <Network size={30} />

          <div>
            <h2>InterData</h2>
            <span>Data Sharing & Harmonization</span>
          </div>
        </div>

        <span className="status">
          ● Platform Online
        </span>
      </header>

      <section className="hero">
        <h1>Healthcare Data Interoperability Platform</h1>

        <p>
          Connect, harmonize, validate and share
          healthcare datasets across organizations.
        </p>
      </section>

      <section className="stats">

        <article>
          <Building2 />
          <h2>3</h2>
          <p>Organizations</p>
        </article>

        <article>
          <Database />
          <h2>12</h2>
          <p>Datasets</p>
        </article>

        <article>
          <CheckCircle />
          <h2>96%</h2>
          <p>Demo quality score</p>
        </article>

        <article>
          <Share2 />
          <h2>5</h2>
          <p>Shared datasets</p>
        </article>

      </section>

      <section className="organizations">

        <h2>Connected Organizations</h2>

        <div className="organization-list">
          <div className="organization">
            <Building2 />
            <h3>Hospital A</h3>
            <p>Patient management data</p>
          </div>

          <div className="organization">
            <Building2 />
            <h3>Research Institute B</h3>
            <p>Research datasets</p>
          </div>

          <div className="organization">
            <Building2 />
            <h3>Healthcare Provider C</h3>
            <p>Clinical information</p>
          </div>
        </div>

      </section>

      <section className="panel">

        <h2>
          <Upload />
          Upload and Harmonize Data
        </h2>

        <p>
          Select a CSV dataset from one of the organizations.
        </p>

        <input
          type="file"
          accept=".csv"
          onChange={(e) => {
            setFile(e.target.files[0]);
            setResult(null);
          }}
        />

        {file && (
          <p className="selected-file">
            Selected file: {file.name}
          </p>
        )}

        <button
          onClick={harmonize}
          disabled={loading}
        >
          {loading
            ? "Processing..."
            : "Harmonize Dataset"}
        </button>

      </section>

      {result && (

        <section className="panel results">

          <h2>
            <FileCheck />
            Harmonization Results
          </h2>

          <p>{result.message}</p>

          <div className="result-stats">
            <div>
              <strong>{result.rows}</strong>
              <span>Rows processed</span>
            </div>

            <div>
              <strong>{result.columns?.length}</strong>
              <span>Standardized fields</span>
            </div>
          </div>

          <h3>Standardized fields</h3>

          <pre>
            {JSON.stringify(result.columns, null, 2)}
          </pre>

          <h3>Harmonized dataset</h3>

          <pre>
            {JSON.stringify(result.data, null, 2)}
          </pre>

        </section>

      )}

      <footer>
        <p>
          InterData | Healthcare Data Sharing Platform
        </p>
        <span>
          Semantic and Syntactic Interoperability Demo
        </span>
      </footer>

    </main>
  );
}

export default App;