// "!important": the theme turns every p, h1, h2 and th white in dark mode, and paper stays white.
/** The lab’s own part of a sheet; the letterhead component needs it by itself. */
export const HEAD_CSS = `
.sheet-head { display: flex; align-items: flex-start; gap: 16px; padding-bottom: 12px; border-bottom: 2px solid #1264c8; }
.sheet-head img { max-width: 110px; max-height: 70px; object-fit: contain; }
.sheet-head h1 { margin: 0; color: #0f2a4a !important; font-size: 20px; line-height: 1.2; }
.sheet-head p, .sheet-note, .sheet-foot { margin: 3px 0 0; color: #475569 !important; font-size: 11.5px; }
`;

/** The look of an invoice or report, on screen and on paper. Plain colours: a sheet of paper has no dark mode. */
export const SHEET_CSS = `
.sheet { box-sizing: border-box; min-width: 520px; padding: 24px; background: #fff; color: #1e293b; font: 13px/1.45 "Segoe UI", Arial, sans-serif; }
.sheet * { box-sizing: border-box; }
${HEAD_CSS}.sheet h2 { margin: 16px 0 8px; color: #0f2a4a !important; font-size: 15px; }
.sheet-facts { display: grid; grid-template-columns: 1fr 1fr; gap: 3px 24px; margin: 12px 0; }
.sheet-facts div { display: flex; gap: 8px; }
.sheet-facts dt { min-width: 92px; color: #64748b; font-weight: 400; }
.sheet-facts dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
.sheet table { width: 100%; margin: 6px 0; border-collapse: collapse; }
.sheet th { padding: 6px 8px; border-bottom: 1px solid #94a3b8; background: #f1f5f9; color: #334155 !important; font-size: 11.5px; text-align: left; }
.sheet td { padding: 6px 8px; border-bottom: 1px solid #e2e8f0; vertical-align: top; overflow-wrap: anywhere; }
.sheet .money { text-align: right; white-space: nowrap; }
.sheet tr { break-inside: avoid; }
.sheet .total td { border-top: 1px solid #94a3b8; border-bottom: 0; font-size: 14px; font-weight: 700; }
.sheet .abnormal { font-weight: 700; }
.sheet-test { break-inside: avoid-page; }
.sheet-sign { margin: 34px 0 0 auto; width: 230px; color: #1e293b !important; padding-top: 6px; border-top: 1px solid #94a3b8; text-align: center; white-space: pre-line; }
.sheet-foot { margin-top: 18px; padding-top: 8px; border-top: 1px solid #e2e8f0; white-space: pre-line; }
.sheet-stamp { color: #b91c1c !important; font-weight: 700; }
.sheet + .sheet { break-before: page; }
`;

/** Prints one element by itself, whatever page it stands on. The browser's print box can also save it as a PDF. */
export function printElement(element: HTMLElement, css: string, page = 'A4'): void {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden';
  document.body.appendChild(frame);
  const paper = frame.contentDocument!;
  const style = paper.createElement('style');
  style.textContent = `@page { size: ${page}; margin: 12mm; } body { margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; } ${css} .sheet { padding: 0; min-width: 0; }`;
  paper.head.appendChild(style);
  paper.title = document.title;
  paper.body.appendChild(paper.importNode(element, true));

  const target = frame.contentWindow!;
  target.addEventListener('afterprint', () => setTimeout(() => frame.remove()));
  // The logo has to be drawn before the sheet is
  void Promise.all([...paper.images].map(image => image.decode().catch(() => undefined))).then(() => {
    target.focus();
    target.print();
  });
}
