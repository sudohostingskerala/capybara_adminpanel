import { useEffect, useMemo, useState } from "react";

import { Header, Panel } from "../components/UI";
import {
  categoryApi,
  sizeChartApi,
  sizeChartAssignmentApi,
} from "../services/api";
import { categoryDepth, getApiErrorMessage } from "../utils/sizeChart";

const getList = (response) =>
  Array.isArray(response.data) ? response.data : response.data?.results || [];

export default function SizeChartAssignments() {
  const [categories, setCategories] = useState([]);
  const [charts, setCharts] = useState([]);
  const [assignments, setAssignments] = useState({});
  const [selections, setSelections] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [savingId, setSavingId] = useState(null);

  const chartsById = useMemo(
    () => new Map(charts.map((chart) => [chart.id, chart])),
    [charts]
  );
  const categoriesById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories]
  );

  const orderedCategories = useMemo(() => {
    const childrenByParent = new Map();
    for (const category of categories) {
      const parentKey = category.parent ?? "root";
      if (!childrenByParent.has(parentKey)) childrenByParent.set(parentKey, []);
      childrenByParent.get(parentKey).push(category);
    }
    const byName = (a, b) => a.name.localeCompare(b.name);
    const ordered = [];
    const visited = new Set();
    const walk = (parentKey) => {
      for (const category of (childrenByParent.get(parentKey) || []).sort(byName)) {
        if (visited.has(category.id)) continue;
        visited.add(category.id);
        ordered.push(category);
        walk(category.id);
      }
    };
    walk("root");
    // Any categories unreachable from a root (stale parent) still show.
    for (const category of [...categories].sort(byName)) {
      if (!visited.has(category.id)) ordered.push(category);
    }
    return ordered;
  }, [categories]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");
      const [categoryResponse, chartResponse, assignmentResponse] =
        await Promise.all([
          categoryApi.list(),
          sizeChartApi.list(),
          sizeChartAssignmentApi.list({ page_size: 200 }),
        ]);
      const categoryList = getList(categoryResponse);
      const chartList = getList(chartResponse);
      const assignmentByCategory = {};
      for (const assignment of getList(assignmentResponse)) {
        assignmentByCategory[assignment.category] = assignment;
      }
      setCategories(categoryList);
      setCharts(chartList);
      setAssignments(assignmentByCategory);
      const initialSelections = {};
      for (const category of categoryList) {
        initialSelections[category.id] =
          category.size_chart ??
          assignmentByCategory[category.id]?.size_chart ??
          "";
      }
      setSelections(initialSelections);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to load category assignments."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const inheritedHint = (category) => {
    let current = category.parent ? categoriesById.get(category.parent) : null;
    const guard = new Set();
    while (current && !guard.has(current.id)) {
      guard.add(current.id);
      const explicit = selections[current.id] || "";
      if (explicit && chartsById.has(Number(explicit))) {
        return chartsById.get(Number(explicit)).name;
      }
      current = current.parent ? categoriesById.get(current.parent) : null;
    }
    return null;
  };

  const handleSave = async (category) => {
    const selected = selections[category.id] || "";
    const existing = assignments[category.id];
    try {
      setSavingId(category.id);
      setError("");
      setSuccess("");

      if (!selected) {
        if (existing) await sizeChartAssignmentApi.remove(existing.id);
      } else if (existing) {
        await sizeChartAssignmentApi.update(existing.id, {
          size_chart: Number(selected),
        });
      } else {
        const response = await sizeChartAssignmentApi.create({
          category: category.id,
          size_chart: Number(selected),
        });
        setAssignments((prev) => ({
          ...prev,
          [category.id]: response.data,
        }));
      }

      setCategories((prev) =>
        prev.map((item) =>
          item.id === category.id
            ? { ...item, size_chart: selected ? Number(selected) : null }
            : item
        )
      );
      if (!selected) {
        setAssignments((prev) => {
          const next = { ...prev };
          delete next[category.id];
          return next;
        });
      }
      setSuccess(`Saved size chart for "${category.name}".`);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to save this assignment."));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <>
      <Header
        title="Category Size Chart Assignments"
        desc="Assign a chart to a category. Categories without an explicit chart may inherit one from an ancestor — there is no global fallback."
      />

      {error && (
        <div className="color-size-error" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="color-size-success" role="status">
          {success}
        </div>
      )}

      <Panel>
        {loading ? (
          <p className="empty">Loading assignments...</p>
        ) : categories.length === 0 ? (
          <p className="empty">No categories found.</p>
        ) : (
          <div className="size-chart-list-wrap">
            <table className="size-chart-list-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Size Chart</th>
                  <th>Effective hint</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {orderedCategories.map((category) => {
                  const depth = categoryDepth(category, categoriesById);
                  const selected = selections[category.id] || "";
                  const hint = !selected ? inheritedHint(category) : null;
                  return (
                    <tr key={category.id}>
                      <td>
                        <span style={{ paddingLeft: `${depth * 20}px` }}>
                          {category.name}
                        </span>
                      </td>
                      <td>
                        <select
                          aria-label={`Size chart for ${category.name}`}
                          value={selected}
                          onChange={(e) =>
                            setSelections((prev) => ({
                              ...prev,
                              [category.id]: e.target.value,
                            }))
                          }
                        >
                          <option value="">
                            No explicit chart (inherit from ancestor)
                          </option>
                          {charts.map((chart) => (
                            <option key={chart.id} value={chart.id}>
                              {chart.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        {selected
                          ? "Explicit assignment"
                          : hint
                            ? `Inherits “${hint}” from an ancestor`
                            : "No chart (no ancestor assignment)"}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn"
                          disabled={savingId === category.id}
                          onClick={() => handleSave(category)}
                        >
                          {savingId === category.id ? "Saving..." : "Save"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
