import { useRef, useState } from "react";
import { adminInvoiceApi } from "../services/api";

function filenameFromResponse(response, invoiceNumber) {
  const disposition = response.headers?.["content-disposition"] || "";
  const match = disposition.match(/filename\*?=(?:UTF-8''|\")?([^\";]+)/i);
  const filename = match?.[1] ? decodeURIComponent(match[1].replace(/\"/g, "").trim()) : "";
  const safeFallback = String(invoiceNumber || "invoice").replace(/[^a-z0-9._-]+/gi, "-");
  return filename || `${safeFallback || "invoice"}.pdf`;
}

export default function InvoiceDownloadButton({ invoice, paymentStatus, compact = false }) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const requestActive = useRef(false);
  const available = Boolean(invoice?.id && invoice.pdf_available);

  const download = async () => {
    if (!available || requestActive.current) return;
    requestActive.current = true;
    setDownloading(true);
    setError("");
    try {
      const response = await adminInvoiceApi.download(invoice.id);
      const blobUrl = URL.createObjectURL(response.data);
      const anchor = document.createElement("a");
      anchor.href = blobUrl;
      anchor.download = filenameFromResponse(response, invoice.invoice_number);
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch (err) {
      const status = err.response?.status;
      setError(status === 404
        ? "The invoice PDF is not available yet."
        : status === 403
          ? "Your account is not authorized to download this invoice."
          : "Unable to download the invoice. Please try again.");
    } finally {
      requestActive.current = false;
      setDownloading(false);
    }
  };

  if (!available) {
    const message = paymentStatus !== "PAID"
      ? "Invoice available after payment is recorded."
      : invoice?.status === "VOID"
        ? "This invoice is void."
        : invoice?.pdf_status === "NOT_GENERATED" || invoice?.pdf_status === "GENERATING"
          ? "Invoice PDF is being prepared."
          : invoice
            ? "Invoice PDF is unavailable. Please try again later or contact support."
            : "No invoice has been issued for this order.";
    return <span className="invoice-download-message" role="status">{message}</span>;
  }

  return (
    <span className="invoice-download-wrap">
      <button type="button" className="btn secondary" onClick={download} disabled={downloading}>
        {downloading ? "Preparing PDF…" : compact ? "Download PDF" : "Download Invoice"}
      </button>
      {error && <small className="invoice-download-error" role="alert">{error}</small>}
    </span>
  );
}
