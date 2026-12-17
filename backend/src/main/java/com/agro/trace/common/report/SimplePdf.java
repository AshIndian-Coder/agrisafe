package com.agro.trace.common.report;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * Minimal dependency-free PDF letter writer: one Helvetica font, A4 pages,
 * 46 lines per page. Used for the downloadable load reports.
 */
public final class SimplePdf {

    private static final int LINES_PER_PAGE = 46;

    private SimplePdf() {
    }

    public static byte[] letter(List<String> lines) {
        List<List<String>> pages = new ArrayList<>();
        for (int i = 0; i < lines.size(); i += LINES_PER_PAGE) {
            pages.add(lines.subList(i, Math.min(lines.size(), i + LINES_PER_PAGE)));
        }
        if (pages.isEmpty()) pages.add(List.of());

        StringBuilder pdf = new StringBuilder();
        List<Integer> offsets = new ArrayList<>();
        offsets.add(0); // objects are 1-based below
        pdf.append("%PDF-1.4\n");
        int font = 3;
        int firstPage = 4;
        int contentObjStart = firstPage + pages.size() * 2;

        appendTracked(pdf, offsets, "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
        StringBuilder pagesObj = new StringBuilder("2 0 obj\n<< /Type /Pages /Kids [");
        for (int i = 0; i < pages.size(); i++) pagesObj.append(firstPage + i * 2).append(" 0 R ");
        pagesObj.append("] /Count ").append(pages.size()).append(" >>\nendobj\n");
        appendTracked(pdf, offsets, pagesObj.toString());
        appendTracked(pdf, offsets, font + " 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n");

        for (int p = 0; p < pages.size(); p++) {
            int objNum = firstPage + p * 2;
            int contentNum = contentObjStart + p;
            appendTracked(pdf, offsets, objNum + " 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] "
                    + "/Contents " + contentNum + " 0 R /Resources << /Font << /F1 " + font + " 0 R >> >> >>\nendobj\n");

            StringBuilder content = new StringBuilder();
            content.append("BT /F1 10 Tf 40 800 Td 13 TL\n");
            for (String line : pages.get(p)) {
                content.append("(").append(escape(line)).append(") Tj T*\n");
            }
            content.append("ET\n");
            byte[] contentBytes = content.toString().getBytes(StandardCharsets.US_ASCII);
            appendTracked(pdf, offsets, contentNum + " 0 obj\n<< /Length " + contentBytes.length + " >>\nstream\n");
            pdf.append(content);
            pdf.append("endstream\nendobj\n");
        }

        int xrefPos = byteLen(pdf);
        int count = offsets.size() - 1;
        pdf.append("xref\n0 ").append(count + 1).append('\n');
        pdf.append("0000000000 65535 f \n");
        for (int i = 1; i <= count; i++) {
            pdf.append(String.format("%010d 00000 n \n", offsets.get(i)));
        }
        pdf.append("trailer\n<< /Size ").append(count + 1).append(" /Root 1 0 R >>\nstartxref\n")
                .append(xrefPos).append("\n%%EOF\n");
        return pdf.toString().getBytes(StandardCharsets.US_ASCII);
    }

    private static void appendTracked(StringBuilder sb, List<Integer> offsets, String s) {
        int idx = sb.length();
        int sp = s.indexOf(' ');
        int obj;
        try {
            obj = Integer.parseInt(s.substring(0, sp).trim());
        } catch (Exception ignored) {
            obj = 0;
        }
        while (offsets.size() <= obj) offsets.add(0);
        offsets.set(obj, idx);
        sb.append(s);
    }

    private static int byteLen(StringBuilder sb) {
        return sb.toString().getBytes(StandardCharsets.US_ASCII).length;
    }

    private static String escape(String s) {
        String clean = s.replaceAll("[^\\x20-\\x7E]", "?");
        return clean.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)");
    }
}
