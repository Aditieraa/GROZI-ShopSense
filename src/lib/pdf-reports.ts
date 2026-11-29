import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

export type PdfReportInput = {
  title: string;
  subtitle: string;
  businessName: string;
  city?: string | undefined;
  currencyCode: string;
  headers: string[];
  rows: Array<Array<unknown>>;
  summaryMetrics?: Array<{ label: string; value: string }>;
};

/** Normalizes currency symbols for standard PDF Type1 fonts (Helvetica lacks ₹ U+20B9). */
function pdfSafeText(value: unknown): string {
  return String(value ?? "")
    .replaceAll("₹", "Rs. ")
    .replaceAll("→", "->")
    .replaceAll("·", " - ")
    .replace(/\s+/g, " ")
    .trim();
}

export function generateFormattedReportPdf(input: PdfReportInput): jsPDF {
  const landscape = input.headers.length > 6;
  const doc = new jsPDF({
    orientation: landscape ? "landscape" : "portrait",
    unit: "pt",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 36;

  // Branded lavender header banner
  doc.setFillColor(128, 100, 217);
  doc.rect(0, 0, pageWidth, 74, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(`GROZI  |  ${pdfSafeText(input.title)}`, margin, 34);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  const storeLine = [input.businessName, input.city, `Currency: ${input.currencyCode}`]
    .filter(Boolean)
    .join("  -  ");
  doc.text(pdfSafeText(storeLine), margin, 54);

  const generatedAt = new Date().toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  doc.text(`Generated: ${pdfSafeText(generatedAt)}`, pageWidth - margin, 54, { align: "right" });

  let cursorY = 96;

  // Subtitle
  doc.setTextColor(80, 74, 104);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(pdfSafeText(input.subtitle), margin, cursorY);
  cursorY += 18;

  // Summary metrics bar
  if (input.summaryMetrics && input.summaryMetrics.length > 0) {
    const metrics = input.summaryMetrics.slice(0, 4);
    const boxW = (pageWidth - margin * 2 - (metrics.length - 1) * 10) / metrics.length;
    metrics.forEach((m, idx) => {
      const x = margin + idx * (boxW + 10);
      doc.setFillColor(244, 240, 253);
      doc.roundedRect(x, cursorY, boxW, 42, 6, 6, "F");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(108, 99, 138);
      doc.text(pdfSafeText(m.label), x + 10, cursorY + 15);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(39, 28, 71);
      doc.text(pdfSafeText(m.value), x + 10, cursorY + 32);
    });
    cursorY += 58;
  }

  // Formatted table
  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin, bottom: 42 },
    head: [input.headers.map(pdfSafeText)],
    body: input.rows.map((r) => r.map(pdfSafeText)),
    theme: "striped",
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      cellPadding: 6,
      textColor: [42, 36, 66],
      lineColor: [232, 227, 245],
      lineWidth: 0.4,
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [104, 80, 189],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 9,
    },
    alternateRowStyles: {
      fillColor: [249, 247, 255],
    },
    didDrawPage: (data) => {
      const pageNum = doc.getNumberOfPages();
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(136, 134, 154);
      doc.text("GROZI - Smart Inventory. Smarter Commerce.", margin, pageHeight - 18);
      doc.text(`Page ${data.pageNumber} of ${pageNum}`, pageWidth - margin, pageHeight - 18, {
        align: "right",
      });
    },
  });

  return doc;
}

export function downloadFormattedReportPdf(input: PdfReportInput, filename: string) {
  const doc = generateFormattedReportPdf(input);
  doc.save(filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
}
