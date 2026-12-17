"use client";

import { useEffect, useRef, useState } from "react";
import { printFontCss, waitForPrintFonts } from "@/lib/utils/print-font";
import {
  PRINT_FRAME_SANDBOX,
  sanitizePrintHtml,
} from "@/lib/utils/html-safety";
import {
  MM_TO_PX,
  pageSizeMm,
  paperLabel,
  parsePaper,
} from "@/lib/utils/paper";

interface Props {
  html: string;
  /** Khổ giấy của mẫu (lib/utils/paper.ts); trống → A5. */
  paperSize?: string | null;
  orientation?: string | null;
}

/**
 * Bản xem trước đúng khổ giấy của mẫu: rộng bằng tờ giấy, lề như khi in; giấy
 * tờ cao ít nhất 1 trang, giấy cuộn dài theo nội dung.
 */
export function PrintPreviewPane({ html, paperSize, orientation }: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [contentHeight, setContentHeight] = useState(0);
  const paper = parsePaper(paperSize);
  const page = pageSizeMm(paper, orientation === "landscape");
  const pageWidth = Math.round(page.width * MM_TO_PX);
  const pageHeight = page.height ? Math.round(page.height * MM_TO_PX) : 0;
  const { marginX, marginY } = paper;

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    const doc = iframe.contentDocument;
    if (!doc) return;

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <style>
            html, body { margin: 0; padding: 0; }
            body {
              font-size: 13px;
              padding: ${marginY}mm ${marginX}mm;
              color: #000;
              overflow-wrap: anywhere;
            }
            table { width: 100%; border-collapse: collapse; }
            td, th { padding: 4px 8px; }
            h1, h2, h3 { margin: 2px 0; }
            img, svg, canvas { max-width: 100%; height: auto; }
            * { box-sizing: border-box; }
          </style>
          <style>${printFontCss()}</style>
        </head>
        <body>${sanitizePrintHtml(html)}</body>
      </html>
    `);
    doc.close();

    // Cao theo nội dung; đo lại khi font in / ảnh tải xong (chữ đổi kích thước)
    const resize = () => {
      if (!iframe.contentDocument?.body) return;
      setContentHeight(iframe.contentDocument.body.scrollHeight);
    };
    setTimeout(resize, 50);
    waitForPrintFonts(doc).then(resize);
    Array.from(doc.images).forEach((img) =>
      img.addEventListener("load", resize)
    );
  }, [html, marginX, marginY, pageWidth]);

  return (
    <div className="flex flex-col items-center">
      <div className="text-xs text-gray-500 mb-2">
        Khổ giấy: {paperLabel(paper.code)}
        {paper.roll ? " (dài theo phiếu)" : ""}
      </div>
      <iframe
        ref={iframeRef}
        sandbox={PRINT_FRAME_SANDBOX}
        className="bg-white shadow-sm shrink-0"
        style={{
          width: `${pageWidth}px`,
          height: `${Math.max(contentHeight, pageHeight, 120)}px`,
          border: 0,
        }}
        title="Print preview"
      />
    </div>
  );
}
