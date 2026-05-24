"""
Generate BINOGEN Phase 3 client presentation (.pptx)
Run: python scripts/generate_phase3_presentation.py
"""

from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
from pptx.dml.color import RGBColor

# Brand palette (matches Mini App)
BG_DARK = RGBColor(0x0A, 0x0D, 0x0A)
BG_CARD = RGBColor(0x14, 0x1F, 0x14)
GREEN = RGBColor(0x00, 0xC8, 0x53)
GREEN_DIM = RGBColor(0x00, 0x7A, 0x33)
WHITE = RGBColor(0xF1, 0xF5, 0xF9)
MUTED = RGBColor(0x94, 0xA3, 0xB8)
ORANGE = RGBColor(0xF9, 0x73, 0x16)
SLIDE_W = Inches(13.333)
SLIDE_H = Inches(7.5)


def set_slide_bg(slide, color=BG_DARK):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_rect(slide, left, top, width, height, fill_color, line_color=None):
    shape = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, left, top, width, height)
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill_color
    if line_color:
        shape.line.color.rgb = line_color
        shape.line.width = Pt(1)
    else:
        shape.line.fill.background()
    return shape


def add_textbox(slide, left, top, width, height, text, size=18, bold=False, color=WHITE, align=PP_ALIGN.LEFT):
    box = slide.shapes.add_textbox(left, top, width, height)
    tf = box.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = MSO_ANCHOR.TOP
    p = tf.paragraphs[0]
    p.text = text
    p.font.size = Pt(size)
    p.font.bold = bold
    p.font.color.rgb = color
    p.font.name = "Segoe UI"
    p.alignment = align
    return box


def add_bullet_slide(prs, title, bullets, subtitle=None):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_textbox(slide, Inches(0.7), Inches(0.45), Inches(12), Inches(0.8), title, 32, True, WHITE)
    if subtitle:
        add_textbox(slide, Inches(0.7), Inches(1.15), Inches(12), Inches(0.5), subtitle, 14, False, MUTED)
    y = Inches(1.85)
    for item in bullets:
        add_textbox(slide, Inches(0.95), y, Inches(11.5), Inches(0.55), f"•  {item}", 17, False, WHITE)
        y += Inches(0.52)
    add_footer(slide)
    return slide


def add_footer(slide, label="BINOGEN · Phase 3 Delivery · Confidential"):
    add_rect(slide, Inches(0), Inches(7.1), SLIDE_W, Inches(0.4), GREEN)
    add_textbox(slide, Inches(0.7), Inches(7.15), Inches(12), Inches(0.35), label, 10, False, MUTED, PP_ALIGN.LEFT)


def add_title_slide(prs, title, subtitle, tag="PHASE 3 DELIVERY"):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_rect(slide, Inches(0), Inches(0), SLIDE_W, Inches(0.12), GREEN)
    add_rect(slide, Inches(0.5), Inches(2.2), Inches(0.08), Inches(1.2), GREEN)
    add_textbox(slide, Inches(0.7), Inches(0.55), Inches(4), Inches(0.5), tag, 12, True, GREEN)
    add_textbox(slide, Inches(0.7), Inches(2.5), Inches(12), Inches(1.8), title, 44, True, WHITE)
    add_textbox(slide, Inches(0.7), Inches(4.2), Inches(11), Inches(1.2), subtitle, 20, False, MUTED)
    add_textbox(slide, Inches(0.7), Inches(6.2), Inches(8), Inches(0.5), "May 2026", 14, False, GREEN)
    return slide


def add_section_slide(prs, section_num, title, subtitle=""):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, BG_CARD)
    add_rect(slide, Inches(0), Inches(0), Inches(0.35), SLIDE_H, GREEN)
    add_textbox(slide, Inches(0.9), Inches(2.8), Inches(2), Inches(0.6), f"{section_num:02d}", 48, True, GREEN)
    add_textbox(slide, Inches(0.9), Inches(3.5), Inches(11), Inches(1.2), title, 40, True, WHITE)
    if subtitle:
        add_textbox(slide, Inches(0.9), Inches(4.6), Inches(10), Inches(0.8), subtitle, 18, False, MUTED)
    add_footer(slide)
    return slide


def add_two_column_slide(prs, title, left_title, left_items, right_title, right_items):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_textbox(slide, Inches(0.7), Inches(0.45), Inches(12), Inches(0.7), title, 30, True, WHITE)
    add_rect(slide, Inches(0.7), Inches(1.5), Inches(5.8), Inches(4.8), BG_CARD, GREEN_DIM)
    add_rect(slide, Inches(6.8), Inches(1.5), Inches(5.8), Inches(4.8), BG_CARD, GREEN_DIM)
    add_textbox(slide, Inches(0.9), Inches(1.65), Inches(5.2), Inches(0.4), left_title, 16, True, GREEN)
    add_textbox(slide, Inches(7.0), Inches(1.65), Inches(5.2), Inches(0.4), right_title, 16, True, GREEN)
    y = Inches(2.15)
    for item in left_items:
        add_textbox(slide, Inches(0.95), y, Inches(5.3), Inches(0.45), f"• {item}", 14, False, WHITE)
        y += Inches(0.42)
    y = Inches(2.15)
    for item in right_items:
        add_textbox(slide, Inches(6.95), y, Inches(5.3), Inches(0.45), f"• {item}", 14, False, WHITE)
        y += Inches(0.42)
    add_footer(slide)
    return slide


def add_architecture_slide(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_textbox(slide, Inches(0.7), Inches(0.4), Inches(12), Inches(0.6), "System Architecture", 30, True, WHITE)
    boxes = [
        ("Telegram Bot", "Entry & Mini App launch", 0.8, 1.4, 2.2, 1.0),
        ("React Mini App", "Trading UI · EN/FR", 4.5, 1.4, 2.2, 1.0),
        ("Express API", "Auth · Sessions · Trades", 0.8, 3.2, 2.2, 1.0),
        ("WebSocket", "Live session updates", 4.5, 3.2, 2.2, 1.0),
        ("MongoDB", "Users & sessions", 0.8, 4.6, 2.2, 1.0),
        ("Partner API", "Live or mock trading", 4.5, 4.6, 2.2, 1.0),
    ]
    for name, desc, x, y, w, h in boxes:
        add_rect(slide, Inches(x), Inches(y), Inches(w), Inches(h), BG_CARD, GREEN_DIM)
        add_textbox(slide, Inches(x + 0.15), Inches(y + 0.12), Inches(w - 0.3), Inches(0.35), name, 14, True, GREEN)
        add_textbox(slide, Inches(x + 0.15), Inches(y + 0.48), Inches(w - 0.3), Inches(0.35), desc, 11, False, MUTED)
    add_textbox(slide, Inches(0.7), Inches(6.0), Inches(12), Inches(0.6),
                "Telegram notifications sent from backend during session lifecycle", 12, False, MUTED)
    add_footer(slide)
    return slide


def add_flow_slide(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_textbox(slide, Inches(0.7), Inches(0.4), Inches(12), Inches(0.6), "Trading Session Lifecycle", 30, True, WHITE)
    steps = [
        "Preparing", "Analyzing", "Signal ready", "Executing",
        "Awaiting result", "Win / Loss", "Martingale (if needed)", "Completed",
    ]
    x0, y0, w, h = 0.55, 1.35, 1.35, 0.75
    for i, step in enumerate(steps):
        col = i % 4
        row = i // 4
        x = x0 + col * (w + 0.15)
        y = y0 + row * (h + 0.25)
        add_rect(slide, Inches(x), Inches(y), Inches(w), Inches(h), BG_CARD, GREEN if i % 2 == 0 else GREEN_DIM)
        add_textbox(slide, Inches(x), Inches(y + 0.12), Inches(w), Inches(h),
                    f"{i+1}. {step}", 12, True, WHITE, PP_ALIGN.CENTER)
    add_textbox(slide, Inches(0.7), Inches(5.5), Inches(12), Inches(0.8),
                "Safety: one active session per user · max steps · profit target stop · stale recovery on restart",
                13, False, MUTED)
    add_footer(slide)
    return slide


def add_metrics_slide(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_textbox(slide, Inches(0.7), Inches(0.4), Inches(12), Inches(0.6), "Delivery Readiness", 30, True, WHITE)
    metrics = [
        ("84/100", "Production readiness", "UAT after credentials"),
        ("3", "Core modules", "Frontend · Backend · Bot"),
        ("8", "Session states", "Full lifecycle engine"),
        ("2", "Languages", "English & French"),
    ]
    x_positions = [0.8, 3.55, 6.3, 9.05]
    for x, (score, label, sub) in zip(x_positions, metrics):
        add_rect(slide, Inches(x), Inches(1.5), Inches(2.85), Inches(2.2), BG_CARD, GREEN_DIM)
        add_textbox(slide, Inches(x), Inches(1.7), Inches(2.85), Inches(0.9), score, 32, True, GREEN, PP_ALIGN.CENTER)
        add_textbox(slide, Inches(x), Inches(2.55), Inches(2.85), Inches(0.4), label, 12, True, WHITE, PP_ALIGN.CENTER)
        add_textbox(slide, Inches(x), Inches(2.95), Inches(2.85), Inches(0.35), sub, 10, False, MUTED, PP_ALIGN.CENTER)
    add_footer(slide)
    return slide


def add_table_slide(prs, title, headers, rows):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_textbox(slide, Inches(0.7), Inches(0.4), Inches(12), Inches(0.55), title, 28, True, WHITE)
    cols = len(headers)
    left = Inches(0.7)
    top = Inches(1.25)
    total_w = Inches(12.0)
    col_w = total_w / cols
    row_h = Inches(0.45)
    for c, h in enumerate(headers):
        add_rect(slide, left + c * col_w, top, col_w, row_h, GREEN_DIM)
        add_textbox(slide, left + c * col_w + Inches(0.05), top + Inches(0.05), col_w - Inches(0.1), row_h,
                    h, 11, True, WHITE, PP_ALIGN.CENTER)
    for r, row in enumerate(rows):
        y = top + row_h + r * row_h
        for c, cell in enumerate(row):
            fill = BG_CARD if r % 2 == 0 else RGBColor(0x10, 0x18, 0x10)
            add_rect(slide, left + c * col_w, y, col_w, row_h, fill)
            add_textbox(slide, left + c * col_w + Inches(0.08), y + Inches(0.06), col_w - Inches(0.16), row_h - Inches(0.1),
                        cell, 11, False, WHITE if c == 0 else MUTED, PP_ALIGN.LEFT if c == 0 else PP_ALIGN.CENTER)
    add_footer(slide)
    return slide


def add_closing_slide(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, BG_CARD)
    add_rect(slide, Inches(0), Inches(0), SLIDE_W, Inches(0.1), GREEN)
    add_textbox(slide, Inches(0.7), Inches(2.5), Inches(12), Inches(1.2), "Next Steps", 40, True, WHITE, PP_ALIGN.CENTER)
    steps = [
        "1. Deploy to HTTPS + connect MongoDB",
        "2. Add Partner API credentials (POCKET_*)",
        "3. Run QA checklist inside Telegram",
        "4. Sign off Phase 3 → production launch",
    ]
    y = Inches(4.0)
    for s in steps:
        add_textbox(slide, Inches(1.2), y, Inches(11), Inches(0.55), s, 20, False, WHITE, PP_ALIGN.CENTER)
        y += Inches(0.65)
    add_textbox(slide, Inches(0.7), Inches(6.2), Inches(12), Inches(0.8),
                "Thank you · Questions welcome", 22, False, GREEN, PP_ALIGN.CENTER)
    return slide


def main():
    prs = Presentation()
    prs.slide_width = SLIDE_W
    prs.slide_height = SLIDE_H

    add_title_slide(
        prs,
        "BINOGEN Telegram Mini App",
        "Phase 3 Delivery — Trading Session Platform\nPartner API · Real-time workflow · Secure architecture",
    )

    add_bullet_slide(
        prs,
        "Agenda",
        [
            "Executive summary & business value",
            "Phase 2 → Phase 3 evolution",
            "What was delivered (scope)",
            "System architecture",
            "User journey & session engine",
            "Security, compliance & positioning",
            "Go-live requirements & roadmap",
        ],
        subtitle="Client presentation · May 2026",
    )

    add_section_slide(prs, 1, "Executive Summary", "From UI prototype to connected trading workspace")

    add_two_column_slide(
        prs,
        "At a glance",
        "Business outcomes",
        [
            "Telegram-native onboarding",
            "Structured trading sessions",
            "Practice & live account modes",
            "Real-time in-app progress",
            "EN/FR notifications",
        ],
        "Technical delivery",
        [
            "Partner API integration layer",
            "Session engine + martingale logic",
            "WebSocket live updates",
            "Production env safeguards",
            "Mock mode for safe demos",
            "84/100 readiness score",
        ],
    )

    add_bullet_slide(
        prs,
        "Phase evolution",
        [
            "Phase 2: Complete UI/UX foundation — Trading, Statistics, Friends, Support, Profile",
            "Phase 2: Browser preview + Telegram shell + bilingual EN/FR",
            "Phase 3: Partner API connection + silent onboarding",
            "Phase 3: Session lifecycle, trades, balances, notifications",
            "Not included: autonomous AI trading, guaranteed profits, admin dashboards",
        ],
        subtitle="Scope boundaries are intentional and documented",
    )

    add_section_slide(prs, 2, "What Was Delivered", "Phase 3 scope only")

    add_table_slide(
        prs,
        "Delivered capabilities",
        ["Capability", "Status", "Notes"],
        [
            ["Partner API client", "Complete", "Auth, register, balances, trades, mock fallback"],
            ["Silent onboarding", "Complete", "Referral via POCKET_REF_ID, no external signup UI"],
            ["Trading session engine", "Complete", "8 states + completion summary"],
            ["Martingale progression", "Complete", "Capped steps, stop on win/target"],
            ["Strategy plans", "Complete", "Conservative · Balanced · Aggressive"],
            ["WebSocket updates", "Complete", "Session + balance broadcasts"],
            ["Telegram notifications", "Complete", "EN/FR session events"],
            ["Security hardening", "Complete", "Rate limits, initData auth, prod CORS"],
        ],
    )

    add_architecture_slide(prs)

    add_flow_slide(prs)

    add_section_slide(prs, 3, "User Experience", "End-to-end flow inside Telegram")

    add_bullet_slide(
        prs,
        "User journey",
        [
            "User opens bot → taps Start → Mini App launches in Telegram",
            "Telegram sign-in — no separate password",
            "Account links to partner program in the background",
            "User selects strategy and asset, starts session",
            "Progress updates in app; optional Telegram messages",
            "Session closes with win/loss summary and balance sync",
        ],
        subtitle="Designed for mobile-first, dark-theme consistency",
    )

    add_two_column_slide(
        prs,
        "Product positioning",
        "We say",
        [
            "Structured trading workflow",
            "Practice environment",
            "Partner-linked onboarding",
            "Professional notifications",
        ],
        "We do not say",
        [
            "Guaranteed profits",
            "Autonomous AI trading",
            "AI prediction claims",
            "Unregulated financial promises",
        ],
    )

    add_section_slide(prs, 4, "Security & Go-Live", "Production-ready practices")

    add_table_slide(
        prs,
        "Go-live checklist",
        ["Requirement", "Owner", "Status"],
        [
            ["Telegram bot token", "Client / DevOps", "Required"],
            ["HTTPS Mini App URL", "DevOps", "Required"],
            ["MongoDB database", "DevOps", "Required"],
            ["POCKET_* API credentials", "Broker partner", "Required for production"],
            ["QA in Telegram (checklist provided)", "QA team", "Before launch"],
        ],
    )

    add_metrics_slide(prs)

    add_two_column_slide(
        prs,
        "Demo mode vs production",
        "Demo / development",
        [
            "Automatic when Partner creds missing",
            "Simulated trades — no real money",
            "Full session flow for reviews",
            "“Demo API” badge visible in app",
        ],
        "Production",
        [
            "Requires POCKET_* credentials",
            "Server refuses start without config",
            "Real partner balances & trades",
            "HTTPS + MongoDB mandatory",
        ],
    )

    add_bullet_slide(
        prs,
        "Risk & compliance (client-facing)",
        [
            "Trading involves risk — outcomes are not guaranteed",
            "Practice mode is for learning and workflow validation",
            "Live trading depends on broker rules and user jurisdiction",
            "Copy and UI avoid “AI guarantee” or profit promises",
        ],
        subtitle="Aligned with responsible product positioning",
    )

    add_bullet_slide(
        prs,
        "Documentation package",
        [
            "FINAL_CLIENT_HANDOFF.md — non-technical overview",
            "FINAL_DELIVERY_REPORT.md — technical audit",
            "API_SETUP.md · DEPLOYMENT.md — operations",
            "TESTING_CHECKLIST.md — QA sign-off",
        ],
        subtitle="All included in project repository",
    )

    add_closing_slide(prs)

    out_path = r"c:\Users\Asif Computer\Desktop\Telegram\EMSOTRADE Product Amjad Account\Phase-2  Mini App Foundation\BINOGEN_Phase3_Client_Presentation.pptx"
    prs.save(out_path)
    print(f"Saved: {out_path}")
    print(f"Slides: {len(prs.slides)}")


if __name__ == "__main__":
    main()
