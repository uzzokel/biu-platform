from decimal import Decimal
from io import BytesIO
from typing import Iterable

from app.models.awpb import AwppbWorkplanItem


def _fmt_num(val: Decimal | float | int | None) -> str:
    if val is None:
        return "0.00"
    return f"{Decimal(str(val)):,.2f}"


def _escape_pdf(text: str) -> str:
    cleaned = "".join(ch if 32 <= ord(ch) <= 126 else " " for ch in (text or ""))
    return (
        cleaned.replace("\\", "\\\\")
        .replace("(", "\\(")
        .replace(")", "\\)")
    )


def _build_simple_pdf(title: str, subtitle: str, lines: list[str]) -> bytes:
    """Minimal valid PDF-1.4 generator with zero external dependencies."""
    ops: list[str] = [
        "q",
        "0.06 0.20 0.35 rg",
        "36 742 540 38 re",
        "f",
        "1 1 1 rg",
        f"BT /F2 13 Tf 48 763 Td ({_escape_pdf(title[:80])}) Tj ET",
        f"BT /F1 9 Tf 48 749 Td ({_escape_pdf(subtitle[:105])}) Tj ET",
        "Q",
    ]

    y = 720
    line_height = 13
    for raw in lines:
        if y < 52:
            break
        text = _escape_pdf(raw[:112])
        font = "/F2 8.5 Tf" if raw.startswith("TOTAL") or raw.startswith("SUMMARY") else "/F1 8 Tf"
        ops.append(f"BT {font} 36 {y} Td ({text}) Tj ET")
        y -= line_height

    stream = "\n".join(ops).encode("latin-1", errors="replace")

    objects = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        (
            b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            b"/Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n"
        ),
        b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
        b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
        f"6 0 obj\n<< /Length {len(stream)} >>\nstream\n".encode("ascii")
        + stream
        + b"\nendstream\nendobj\n",
    ]

    pdf = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objects:
        offsets.append(len(pdf))
        pdf.extend(obj)

    xref_start = len(pdf)
    pdf.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    pdf.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        pdf.extend(f"{off:010d} 00000 n \n".encode("ascii"))

    pdf.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_start}\n%%EOF".encode(
            "ascii"
        )
    )
    return bytes(pdf)


def build_workplan_excel(items: Iterable[AwppbWorkplanItem]) -> tuple[bytes, str, str]:
    rows = list(items)
    headers = [
        "ID",
        "Activity Code",
        "Component / Department",
        "Category",
        "State / HQ",
        "Currency",
        "Description",
        "Unit Cost",
        "Quantity",
        "Total Cost",
        "Period",
        "Responsible Officer",
        "Remarks",
    ]

    try:
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill

        wb = Workbook()
        ws = wb.active
        ws.title = "AWPB Construction"

        header_fill = PatternFill(start_color="0F3359", end_color="0F3359", fill_type="solid")
        header_font = Font(color="FFFFFF", bold=True)
        ws.append(headers)
        for cell in ws[1]:
            cell.fill = header_fill
            cell.font = header_font

        total_budget = Decimal("0.00")
        for item in rows:
            cost = Decimal(str(item.total_cost or 0))
            total_budget += cost
            ws.append([
                item.id,
                item.activity_code or "",
                item.component_department,
                item.category,
                item.state_hq,
                item.currency,
                item.description,
                float(item.unit_cost or 0),
                float(item.quantity or 0),
                float(cost),
                item.period,
                item.responsible_officer,
                item.remarks or "",
            ])

        ws.append(["", "", "", "", "", "", "TOTAL", "", "", float(total_budget), "", "", ""])

        buf = BytesIO()
        wb.save(buf)
        return (
            buf.getvalue(),
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "awpb-budget-construction.xlsx",
        )
    except ImportError:
        import csv
        from io import StringIO

        sio = StringIO()
        writer = csv.writer(sio)
        writer.writerow(headers)
        total_budget = Decimal("0.00")
        for item in rows:
            cost = Decimal(str(item.total_cost or 0))
            total_budget += cost
            writer.writerow([
                item.id,
                item.activity_code or "",
                item.component_department,
                item.category,
                item.state_hq,
                item.currency,
                item.description,
                _fmt_num(item.unit_cost),
                _fmt_num(item.quantity),
                _fmt_num(cost),
                item.period,
                item.responsible_officer,
                item.remarks or "",
            ])
        writer.writerow(["", "", "", "", "", "", "TOTAL", "", "", _fmt_num(total_budget), "", "", ""])
        return (
            sio.getvalue().encode("utf-8-sig"),
            "text/csv; charset=utf-8",
            "awpb-budget-construction.csv",
        )


def build_workplan_pdf(items: Iterable[AwppbWorkplanItem], filter_summary: str) -> bytes:
    rows = list(items)
    total_budget = sum((Decimal(str(i.total_cost or 0)) for i in rows), Decimal("0.00"))

    lines = [
        f"Records: {len(rows)}  |  TOTAL Budget: {_fmt_num(total_budget)}",
        "ID | Dept / Component | Category | State/HQ | Period | Total Cost",
        "-" * 108,
    ]
    for item in rows:
        lines.append(
            f"#{item.id} | {item.component_department[:24]} | {item.category[:18]} | "
            f"{item.state_hq[:14]} | {item.period[:10]} | {item.currency} {_fmt_num(item.total_cost)}"
        )
        lines.append(f"   Desc: {item.description[:92]} (Officer: {item.responsible_officer[:24]})")

    return _build_simple_pdf(
        "BIU AWPB — BUDGET CONSTRUCTION REPORT",
        filter_summary or "All records",
        lines,
    )


def build_performance_pdf(items: Iterable[AwppbWorkplanItem], filter_summary: str) -> bytes:
    rows = list(items)
    total_budget = sum((Decimal(str(i.total_cost or 0)) for i in rows), Decimal("0.00"))
    total_disbursed = sum(
        (
            Decimal(str(i.performance.amount_disbursed or 0))
            if i.performance
            else Decimal("0.00")
        )
        for i in rows
    )
    overall_pct = (
        (total_disbursed / total_budget * Decimal("100"))
        if total_budget > 0
        else Decimal("0.00")
    )

    lines = [
        f"SUMMARY: Items={len(rows)} | Budget={_fmt_num(total_budget)} | "
        f"Disbursed={_fmt_num(total_disbursed)} | Overall={overall_pct:.2f}%",
        "ID | Dept / Component | Target | Disbursed | % Achieved | RAG",
        "-" * 108,
    ]
    for item in rows:
        perf = item.performance
        disbursed = Decimal(str(perf.amount_disbursed or 0)) if perf else Decimal("0.00")
        pct = (
            (disbursed / Decimal(str(item.total_cost)) * Decimal("100"))
            if Decimal(str(item.total_cost or 0)) > 0
            else Decimal("0.00")
        )
        rag = (perf.rag_status if perf else "red").upper()
        lines.append(
            f"#{item.id} | {item.component_department[:24]} | {_fmt_num(item.total_cost)} | "
            f"{_fmt_num(disbursed)} | {pct:.2f}% | {rag}"
        )
        if perf and (perf.observations or perf.corrective_action):
            note = f"Obs: {perf.observations or '-'} | Action: {perf.corrective_action or '-'}"
            lines.append(f"   {note[:102]}")

    return _build_simple_pdf(
        "BIU AWPB — BUDGET PERFORMANCE REPORT",
        f"{filter_summary or 'All records'}  |  RAG: <=50% RED, 51-90% AMBER, 91-100% GREEN",
        lines,
    )