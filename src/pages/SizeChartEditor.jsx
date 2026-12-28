import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { Header, Panel } from "../components/UI";
import { sizeChartApi } from "../services/api";
import {
  buildSizeChartPayload,
  cellKey,
  chartToMatrixState,
  flattenApiErrors,
  getApiErrorMessage,
  makeClientKey,
  validateMatrix,
} from "../utils/sizeChart";

function emptyRow() {
  const clientKey = makeClientKey("row");
  return {
    key: `new:${clientKey}`,
    client_key: clientKey,
    size_label: "",
    age_range: "",
    is_active: true,
  };
}

function emptyColumn() {
  const clientKey = makeClientKey("col");
  return {
    key: `new:${clientKey}`,
    client_key: clientKey,
    label: "",
    unit: "cm",
    is_active: true,
  };
}

function slugify(value) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function SizeChartEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEditMode = Boolean(id);

  const [chart, setChart] = useState({
    name: "",
    slug: "",
    description: "",
    is_active: true,
  });
  const [columns, setColumns] = useState(() => [emptyColumn()]);
  const [rows, setRows] = useState(() => [emptyRow()]);
  const [cells, setCells] = useState({});

  const [loading, setLoading] = useState(isEditMode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState([]);

  const initialSnapshot = useRef("");

  const snapshot = useMemo(
    () => JSON.stringify({ chart, columns, rows, cells }),
    [chart, columns, rows, cells]
  );
  const isDirty =
    initialSnapshot.current !== "" && snapshot !== initialSnapshot.current;

  useEffect(() => {
    const warn = (event) => {
      if (!isDirty) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  const applyChart = (data) => {
    const matrix = chartToMatrixState(data);
    setChart({
      name: data.name || "",
      slug: data.slug || "",
      description: data.description || "",
      is_active: data.is_active !== false,
    });
    setColumns(matrix.columns.length ? matrix.columns : [emptyColumn()]);
    setRows(matrix.rows.length ? matrix.rows : [emptyRow()]);
    setCells(matrix.cells);
  };

  useEffect(() => {
    if (!isEditMode) {
      initialSnapshot.current = JSON.stringify({
        chart,
        columns,
        rows,
        cells,
      });
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError("");
        const response = await sizeChartApi.detail(id);
        if (!cancelled) applyChart(response.data);
      } catch (err) {
        if (!cancelled)
          setError(getApiErrorMessage(err, "Unable to load size chart."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // Initial snapshot is captured once state settles below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!loading && initialSnapshot.current === "") {
      initialSnapshot.current = snapshot;
    }
  }, [loading, snapshot]);

  const setChartField = (field, value) =>
    setChart((prev) => ({ ...prev, [field]: value }));

  const updateItem = (setter, key, field, value) =>
    setter((prev) =>
      prev.map((item) => (item.key === key ? { ...item, [field]: value } : item))
    );

  const moveItem = (setter, key, direction) =>
    setter((prev) => {
      const index = prev.findIndex((item) => item.key === key);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const removeRow = (row) => {
    const dependent = Object.keys(cells).filter((key) =>
      key.startsWith(`${row.key}|`)
    ).length;
    if (
      row.id &&
      dependent > 0 &&
      !window.confirm(
        `Remove size "${row.size_label}"? Its ${dependent} cell value(s) will be deleted when you save.`
      )
    ) {
      return;
    }
    setRows((prev) => prev.filter((item) => item.key !== row.key));
    setCells((prev) =>
      Object.fromEntries(
        Object.entries(prev).filter(([key]) => !key.startsWith(`${row.key}|`))
      )
    );
  };

  const removeColumn = (column) => {
    const dependent = Object.keys(cells).filter((key) =>
      key.endsWith(`|${column.key}`)
    ).length;
    if (
      column.id &&
      dependent > 0 &&
      !window.confirm(
        `Remove measurement "${column.label}"? Its ${dependent} cell value(s) will be deleted when you save.`
      )
    ) {
      return;
    }
    setColumns((prev) => prev.filter((item) => item.key !== column.key));
    setCells((prev) =>
      Object.fromEntries(
        Object.entries(prev).filter(([key]) => !key.endsWith(`|${column.key}`))
      )
    );
  };

  const setCellValue = (rowKey, colKey, value) => {
    const key = cellKey(rowKey, colKey);
    setCells((prev) => ({
      ...prev,
      [key]: { ...(prev[key] || {}), value },
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setFieldErrors([]);

    if (!chart.name.trim()) {
      setError("Chart name is required.");
      return;
    }
    const problems = validateMatrix(columns, rows);
    if (problems.length) {
      setFieldErrors(problems);
      return;
    }

    const payload = buildSizeChartPayload({ chart, columns, rows, cells });
    if (!payload.slug) payload.slug = slugify(payload.name);

    try {
      setSaving(true);
      const response = isEditMode
        ? await sizeChartApi.update(id, payload)
        : await sizeChartApi.create(payload);
      applyChart(response.data);
      initialSnapshot.current = "";
      if (!isEditMode) {
        navigate(`/admin/size-charts/${response.data.id}/edit`, {
          replace: true,
        });
      }
    } catch (err) {
      const messages = flattenApiErrors(err.response?.data);
      if (messages.length) {
        setFieldErrors(messages);
      } else {
        setError(getApiErrorMessage(err, "Unable to save size chart."));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (
      isDirty &&
      !window.confirm("Discard unsaved size chart changes?")
    ) {
      return;
    }
    navigate("/admin/size-charts");
  };

  if (loading) {
    return (
      <>
        <Header title="Size Chart" desc="Loading..." />
        <Panel>
          <p className="empty">Loading size chart...</p>
        </Panel>
      </>
    );
  }

  return (
    <>
      <Header
        title={isEditMode ? "Edit Size Chart" : "New Size Chart"}
        desc="Rows are sizes; columns are measurements. Order here is the order shown to customers."
      >
        <Link className="btn secondary" to="/admin/size-charts">
          All Size Charts
        </Link>
      </Header>

      {error && (
        <div className="color-size-error" role="alert">
          {error}
        </div>
      )}
      {fieldErrors.length > 0 && (
        <div className="color-size-error" role="alert">
          <strong>Please fix the following:</strong>
          <ul>
            {fieldErrors.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <Panel>
          <div className="size-chart-meta-grid">
            <label className="category-field">
              Chart name *
              <input
                value={chart.name}
                onChange={(e) => setChartField("name", e.target.value)}
                placeholder="e.g. Kids Dresses"
                required
              />
            </label>
            <label className="category-field">
              Slug *
              <input
                value={chart.slug}
                onChange={(e) => setChartField("slug", e.target.value)}
                onBlur={() =>
                  setChartField("slug", chart.slug.trim() || slugify(chart.name))
                }
                placeholder="kids-dresses"
                required
              />
            </label>
            <label className="category-field">
              Description
              <input
                value={chart.description}
                onChange={(e) => setChartField("description", e.target.value)}
                placeholder="Optional description"
              />
            </label>
            <label className="category-toggle">
              <div className="category-toggle-text">
                <strong>Active</strong>
                <small>Inactive charts are not resolved for shoppers.</small>
              </div>
              <input
                type="checkbox"
                checked={chart.is_active}
                onChange={(e) => setChartField("is_active", e.target.checked)}
              />
              <span className="category-toggle-ui" />
            </label>
          </div>
        </Panel>

        <Panel>
          <div className="size-chart-matrix-head">
            <h3>Measurement Matrix</h3>
            <div className="size-chart-row-actions">
              <button
                type="button"
                className="btn secondary"
                onClick={() => setRows((prev) => [...prev, emptyRow()])}
              >
                + Add Size Row
              </button>
              <button
                type="button"
                className="btn secondary"
                onClick={() => setColumns((prev) => [...prev, emptyColumn()])}
              >
                + Add Measurement Column
              </button>
            </div>
          </div>
          <p className="size-chart-matrix-hint">
            Items marked <span className="badge">New</span> are created on
            save. Removing a saved row or column deletes its cells when you
            save.
          </p>

          <div className="size-chart-matrix-wrap">
            <table className="size-chart-matrix">
              <thead>
                <tr>
                  <th className="size-chart-size-head">Size / Age range</th>
                  {columns.map((column, colIndex) => (
                    <th key={column.key}>
                      <div className="size-chart-col-controls">
                        <input
                          aria-label="Measurement label"
                          value={column.label}
                          onChange={(e) =>
                            updateItem(setColumns, column.key, "label", e.target.value)
                          }
                          placeholder="Measurement"
                        />
                        <input
                          aria-label="Unit"
                          value={column.unit}
                          onChange={(e) =>
                            updateItem(setColumns, column.key, "unit", e.target.value)
                          }
                          placeholder="cm"
                        />
                        {!column.id && <span className="badge">New</span>}
                        <div className="size-chart-row-actions">
                          <button
                            type="button"
                            className="btn secondary"
                            disabled={colIndex === 0}
                            onClick={() => moveItem(setColumns, column.key, -1)}
                          >
                            ←
                          </button>
                          <button
                            type="button"
                            className="btn secondary"
                            disabled={colIndex === columns.length - 1}
                            onClick={() => moveItem(setColumns, column.key, 1)}
                          >
                            →
                          </button>
                          <button
                            type="button"
                            className="btn danger"
                            onClick={() => removeColumn(column)}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, rowIndex) => (
                  <tr key={row.key}>
                    <th>
                      <div className="size-chart-row-controls">
                        <input
                          aria-label="Size label"
                          value={row.size_label}
                          onChange={(e) =>
                            updateItem(setRows, row.key, "size_label", e.target.value)
                          }
                          placeholder="Size e.g. 12"
                        />
                        <input
                          aria-label="Age range"
                          value={row.age_range}
                          onChange={(e) =>
                            updateItem(setRows, row.key, "age_range", e.target.value)
                          }
                          placeholder="Age range e.g. 1-2Y"
                        />
                        {!row.id && <span className="badge">New</span>}
                        <div className="size-chart-row-actions">
                          <button
                            type="button"
                            className="btn secondary"
                            disabled={rowIndex === 0}
                            onClick={() => moveItem(setRows, row.key, -1)}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            className="btn secondary"
                            disabled={rowIndex === rows.length - 1}
                            onClick={() => moveItem(setRows, row.key, 1)}
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            className="btn danger"
                            onClick={() => removeRow(row)}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </th>
                    {columns.map((column) => {
                      const entry = cells[cellKey(row.key, column.key)];
                      return (
                        <td key={column.key}>
                          <input
                            aria-label={`${row.size_label || "Size"} ${column.label || "measurement"} value`}
                            inputMode="decimal"
                            value={entry?.value ?? ""}
                            onChange={(e) =>
                              setCellValue(row.key, column.key, e.target.value)
                            }
                            placeholder="—"
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length === 0 && (
            <p className="empty">No size rows. Add a row to continue.</p>
          )}
          {columns.length === 0 && (
            <p className="empty">No measurement columns. Add a column to continue.</p>
          )}
        </Panel>

        <div className="category-form-actions">
          <button
            type="button"
            className="btn secondary"
            onClick={handleCancel}
            disabled={saving}
          >
            Cancel
          </button>
          <button type="submit" className="btn" disabled={saving}>
            {saving ? "Saving..." : isEditMode ? "Save Changes" : "Create Size Chart"}
          </button>
        </div>
      </form>
    </>
  );
}
