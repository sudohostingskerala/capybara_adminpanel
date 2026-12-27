import { useCallback, useEffect, useState } from "react";
import { Header, Panel, Button } from "../components/UI";
import { couponApi } from "../services/api";

const blank = { name: "", code: "", discount_percentage: "", enabled: true };
const messageFor = (error) => {
  const data = error.response?.data;
  if (data?.detail) return data.detail;
  return data ? Object.entries(data).map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(" ") : value}`).join(" ") : "Unable to complete coupon request.";
};

export default function Coupons() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await couponApi.list();
      setRows(Array.isArray(data) ? data : data?.results || []);
      setError("");
    } catch (err) { setError(messageFor(err)); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (event) => {
    event.preventDefault(); setBusy(true); setNotice(""); setError("");
    try {
      const payload = { ...form, code: form.code.trim().toUpperCase(), discount_percentage: Number(form.discount_percentage) };
      if (editing) await couponApi.update(editing, payload); else await couponApi.create(payload);
      setNotice(editing ? "Coupon updated." : "Coupon created."); setForm(blank); setEditing(null); await load();
    } catch (err) { setError(messageFor(err)); } finally { setBusy(false); }
  };
  const edit = (row) => { setEditing(row.id); setForm({ name: row.name, code: row.code, discount_percentage: row.discount_percentage, enabled: row.enabled }); setNotice(""); setError(""); };
  const toggle = async (row) => {
    try { await couponApi.update(row.id, { enabled: !row.enabled }); setNotice(`Coupon ${row.enabled ? "disabled" : "enabled"}.`); await load(); }
    catch (err) { setError(messageFor(err)); }
  };
  const remove = async (row) => {
    if (!window.confirm(`Permanently delete coupon ${row.name}? Existing order snapshots will be retained.`)) return;
    try { await couponApi.remove(row.id); setNotice("Coupon deleted."); await load(); }
    catch (err) { setError(messageFor(err)); }
  };

  return <>
    <Header title="Coupons" desc="Create and manage checkout discount codes." />
    <Panel>
      <form onSubmit={save} className="coupon-admin-form">
        <label>Coupon Name<input required maxLength="150" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label>Coupon Code<input required maxLength="64" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></label>
        <label>Discount Percentage<input required type="number" min="0.01" max="100" step="0.01" value={form.discount_percentage} onChange={(e) => setForm({ ...form, discount_percentage: e.target.value })} /></label>
        <label>Status<select value={form.enabled ? "true" : "false"} onChange={(e) => setForm({ ...form, enabled: e.target.value === "true" })}><option value="true">Enabled</option><option value="false">Disabled</option></select></label>
        <div><Button type="submit">{busy ? "Saving…" : editing ? "Save Coupon" : "Create Coupon"}</Button> {editing && <Button secondary onClick={() => { setEditing(null); setForm(blank); }}>Cancel</Button>}</div>
      </form>
      {notice && <p role="status">{notice}</p>}{error && <p role="alert" className="error">{error}</p>}
    </Panel>
    <Panel><div className="table-wrap"><table><thead><tr><th>Coupon Name</th><th>Coupon Code</th><th>Discount</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.id}><td>{row.name}</td><td>{row.code}</td><td>{row.discount_percentage}%</td><td>{row.enabled ? "Enabled" : "Disabled"}</td><td>{new Date(row.created_at).toLocaleDateString()}</td><td><button onClick={() => edit(row)}>Edit</button> <button onClick={() => toggle(row)}>{row.enabled ? "Disable" : "Enable"}</button> <button onClick={() => remove(row)}>Delete</button></td></tr>)}{!rows.length && <tr><td colSpan="6">No coupons found.</td></tr>}</tbody>
    </table></div></Panel>
  </>;
}
