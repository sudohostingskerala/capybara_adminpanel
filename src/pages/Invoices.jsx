import { useCallback, useEffect, useState } from "react";
import { Header, Panel } from "../components/UI";
import InvoiceDownloadButton from "../components/InvoiceDownloadButton";
import { adminInvoiceApi } from "../services/api";

export default function Invoices() {
  const [data, setData] = useState({ results: [], count: 0, next: null, previous: null });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await adminInvoiceApi.list({ page });
      setData(response.data);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to load invoices.");
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { load(); }, [load]);

  const formatDate = (value) => value
    ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    : "—";
  const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

  return (
    <>
      <Header title="Invoices" desc="View issued invoices and download their stored PDFs." />
      <Panel>
        {loading && <div className="empty">Loading invoices...</div>}
        {error && <div className="category-form-error" role="alert">{error}</div>}
        {!loading && !error && data?.results.length === 0 && (
          <div className="empty">No invoices have been issued yet. Invoices are created after eligible paid orders.</div>
        )}
        {!loading && !error && data?.results.length > 0 && (
          <>
            <div className="table-wrap">
              <table>
                <thead><tr>
                  <th>Invoice</th><th>Order</th><th>Customer</th><th>Invoice Date</th>
                  <th>PDF Status</th><th>Total</th><th>Action</th>
                </tr></thead>
                <tbody>{data?.results.map((invoice) => (
                  <tr key={invoice.id}>
                    <td><b>{invoice.invoice_number}</b><small style={{ display: "block", marginTop: 4, color: "#8a93a1" }}>{invoice.status}</small></td>
                    <td>#{invoice.order_number}</td>
                    <td><b>{invoice.customer_name || "—"}</b>{invoice.customer_email && <small style={{ display: "block", marginTop: 4, color: "#8a93a1" }}>{invoice.customer_email}</small>}</td>
                    <td>{formatDate(invoice.issue_date)}</td>
                    <td>{invoice.pdf_status}{invoice.fulfillment_status && <small style={{ display: "block", marginTop: 4, color: "#8a93a1" }}>{invoice.fulfillment_status}</small>}</td>
                    <td><b>{money(invoice.grand_total)}</b></td>
                    <td><InvoiceDownloadButton invoice={{ ...invoice, pdf_available: invoice.status === "ISSUED" && invoice.pdf_status === "READY" }} paymentStatus="PAID" compact /></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <div className="invoice-pagination">
              <span>{data.count} invoice{data.count === 1 ? "" : "s"}</span>
              <div>
                <button type="button" className="btn secondary" disabled={!data.previous || loading} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button>
                <button type="button" className="btn secondary" disabled={!data.next || loading} onClick={() => setPage((value) => value + 1)}>Next</button>
              </div>
            </div>
          </>
        )}
      </Panel>
    </>
  );
}
