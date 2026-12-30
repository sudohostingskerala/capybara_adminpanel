import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { Header, Panel } from "../components/UI";
import { sizeChartApi } from "../services/api";
import { getApiErrorMessage } from "../utils/sizeChart";

const getList = (response) =>
  Array.isArray(response.data) ? response.data : response.data?.results || [];

export default function SizeCharts() {
  const [charts, setCharts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState(null);

  const loadCharts = async () => {
    try {
      setLoading(true);
      setError("");
      const response = await sizeChartApi.list();
      setCharts(getList(response));
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to load size charts."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCharts();
  }, []);

  const handleDelete = async (chart) => {
    const confirmed = window.confirm(
      `Delete size chart "${chart.name}"? This cannot be undone.`
    );
    if (!confirmed) return;

    try {
      setDeletingId(chart.id);
      setError("");
      await sizeChartApi.remove(chart.id);
      setCharts((previous) =>
        previous.filter((item) => item.id !== chart.id)
      );
    } catch (err) {
      // ProtectedError responses (chart still referenced) surface here
      // as a controlled detail message from the API.
      setError(getApiErrorMessage(err, "Unable to delete this size chart."));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <>
      <Header
        title="Size Charts"
        desc="Uploaded chart images assigned to products and categories."
      >
        <Link className="btn" to="/admin/size-charts/new">
          + New Size Chart
        </Link>
      </Header>

      {error && (
        <div className="color-size-error" role="alert">
          {error}
        </div>
      )}

      <Panel>
        {loading ? (
          <p className="empty">Loading size charts...</p>
        ) : charts.length === 0 ? (
          <div className="empty">
            <p>No size charts yet.</p>
            <Link className="btn" to="/admin/size-charts/new">
              Create your first size chart
            </Link>
          </div>
        ) : (
          <div className="size-chart-list-wrap">
            <table className="size-chart-list-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Slug</th>
                  <th>Description</th>
                  <th>Image</th>
                  <th>Products</th>
                  <th>Categories</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {charts.map((chart) => (
                  <tr key={chart.id}>
                    <td>{chart.name}</td>
                    <td>{chart.slug}</td>
                    <td>{chart.description || "—"}</td>
                    <td>
                      {chart.image ? (
                        <img
                          className="size-chart-thumb"
                          src={chart.image}
                          alt={chart.name}
                        />
                      ) : (
                        "No image"
                      )}
                    </td>
                    <td>{chart.product_usage_count ?? "—"}</td>
                    <td>{chart.category_usage_count ?? "—"}</td>
                    <td>{chart.is_active ? "Active" : "Inactive"}</td>
                    <td>
                      <div className="size-chart-row-actions">
                        <Link
                          className="btn secondary"
                          to={`/admin/size-charts/${chart.id}/edit`}
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          className="btn danger"
                          disabled={deletingId === chart.id}
                          onClick={() => handleDelete(chart)}
                        >
                          {deletingId === chart.id ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
