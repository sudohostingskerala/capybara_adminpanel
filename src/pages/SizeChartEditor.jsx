import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { Header, Panel } from "../components/UI";
import { sizeChartApi } from "../services/api";
import { flattenApiErrors, getApiErrorMessage } from "../utils/sizeChart";

// Image-based size chart editor. The former matrix editor
// (rows/columns/cells) is dormant legacy: utils/sizeChart.js still
// contains the old payload builder, but this page no longer uses it.

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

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

  const [form, setForm] = useState({
    name: "",
    slug: "",
    description: "",
    is_active: true,
  });
  const [existingImage, setExistingImage] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [removeImage, setRemoveImage] = useState(false);
  const [fileError, setFileError] = useState("");

  const [loading, setLoading] = useState(isEditMode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState([]);

  useEffect(() => {
    if (!isEditMode) return;
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError("");
        const response = await sizeChartApi.detail(id);
        if (cancelled) return;
        const chart = response.data;
        setForm({
          name: chart.name || "",
          slug: chart.slug || "",
          description: chart.description || "",
          is_active: chart.is_active !== false,
        });
        setExistingImage(chart.image || "");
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
  }, [id, isEditMode]);

  useEffect(() => {
    return () => {
      if (preview.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    setFileError("");
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setFileError("Please choose a JPEG, PNG, or WebP image.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setFileError("Image must be at most 5 MB.");
      event.target.value = "";
      return;
    }
    setSelectedFile(file);
    setRemoveImage(false);
    setPreview(URL.createObjectURL(file));
    event.target.value = "";
  };

  const clearImageSelection = () => {
    setSelectedFile(null);
    setPreview("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setFieldErrors([]);
    setFileError("");

    if (!form.name.trim()) {
      setError("Chart name is required.");
      return;
    }
    if (selectedFile && removeImage) {
      setFileError("Choose either a replacement image or remove the existing image, not both.");
      return;
    }

    const formData = new FormData();
    formData.append("name", form.name.trim());
    formData.append("slug", form.slug.trim() || slugify(form.name));
    formData.append("description", form.description || "");
    formData.append("is_active", String(form.is_active));
    if (selectedFile) formData.append("image", selectedFile);
    if (removeImage) formData.append("remove_image", "true");

    try {
      setSaving(true);
      const response = isEditMode
        ? await sizeChartApi.update(id, formData)
        : await sizeChartApi.create(formData);
      if (!isEditMode) {
        navigate(`/admin/size-charts/${response.data.id}/edit`, {
          replace: true,
        });
      } else {
        setExistingImage(response.data.image || "");
        clearImageSelection();
        setRemoveImage(false);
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

  const shownImage = preview || (!removeImage ? existingImage : "");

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
        desc="Upload the size-chart image customers will see for products assigned this chart."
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

      <form onSubmit={handleSubmit} className="size-chart-editor">
        <Panel>
          <h3>Chart Details</h3>
          <div className="size-chart-meta-grid">
            <label className="category-field">
              Chart name *
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="e.g. Kids Dresses"
                required
              />
            </label>
            <label className="category-field">
              Slug *
              <input
                name="slug"
                value={form.slug}
                onChange={handleChange}
                onBlur={() =>
                  setForm((prev) => ({
                    ...prev,
                    slug: prev.slug.trim() || slugify(prev.name),
                  }))
                }
                placeholder="kids-dresses"
                required
              />
            </label>
            <label className="category-field" style={{ gridColumn: "1 / -1" }}>
              Description
              <textarea
                name="description"
                rows="3"
                value={form.description}
                onChange={handleChange}
                placeholder="Optional description shown with the chart"
              />
            </label>
            <label className="category-toggle size-chart-active">
              <div className="category-toggle-text">
                <strong>Active</strong>
                <small>Inactive charts are not resolved for shoppers.</small>
              </div>
              <input
                type="checkbox"
                name="is_active"
                checked={form.is_active}
                onChange={handleChange}
              />
              <span className="category-toggle-ui" />
            </label>
          </div>
        </Panel>

        <Panel>
          <h3>Chart Image</h3>
          <div className="size-chart-panel-body">
          <p className="size-chart-matrix-hint">
            JPEG, PNG, or WebP, up to 5 MB. Uploading a new image replaces
            the current one when you save.
          </p>

          {shownImage ? (
            <div className="category-image-preview size-chart-preview">
              <img src={shownImage} alt={form.name || "Size chart"} />
            </div>
          ) : (
            <p className="size-chart-no-image">No image uploaded for this chart yet.</p>
          )}

          {fileError && (
            <div className="color-size-error" role="alert">
              {fileError}
            </div>
          )}

          <div className="size-chart-row-actions" style={{ marginTop: "12px" }}>
            <label className="category-upload">
              <strong>{existingImage || selectedFile ? "Replace Image" : "Choose Image"}</strong>
              <small>PNG, JPG or WEBP (max 5 MB)</small>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                onChange={handleFileChange}
              />
            </label>
            {selectedFile && (
              <button type="button" className="btn secondary" onClick={clearImageSelection}>
                Cancel replacement
              </button>
            )}
            {(existingImage || selectedFile) && !removeImage && (
              <button
                type="button"
                className="btn danger"
                onClick={() => {
                  clearImageSelection();
                  setRemoveImage(true);
                }}
              >
                Remove image
              </button>
            )}
            {removeImage && (
              <span className="badge">Image will be removed on save</span>
            )}
          </div>
          </div>
        </Panel>

        <div className="category-form-actions">
          <button
            type="button"
            className="btn secondary"
            onClick={() => navigate("/admin/size-charts")}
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
