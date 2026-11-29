"""Render the canonical Markdown report as the single Moodle PDF, without execution stamps."""
import argparse
import hashlib
from pathlib import Path
import re
import textwrap
from xml.sax.saxutils import escape

import reportlab
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak, Table, TableStyle, Preformatted, Image, KeepTogether
from reportlab.graphics.shapes import Drawing, Rect, String, Line, Polygon
from pypdf import PdfReader, PdfWriter

ROOT = Path(__file__).resolve().parents[2]
INK, TEAL, SOFT = colors.HexColor('#183432'), colors.HexColor('#086457'), colors.HexColor('#e9f1eb')
WIDTH = 479
fonts = Path(reportlab.__file__).parent / 'fonts'
for name, file in [('Vera', 'Vera.ttf'), ('VeraBold', 'VeraBd.ttf'), ('VeraItalic', 'VeraIt.ttf')]:
    pdfmetrics.registerFont(TTFont(name, str(fonts / file)))
pdfmetrics.registerFontFamily('Vera', normal='Vera', bold='VeraBold', italic='VeraItalic', boldItalic='VeraBold')
styles = getSampleStyleSheet()
styles.add(ParagraphStyle('BodyReport', fontName='Vera', fontSize=9.2, leading=14, textColor=INK, spaceAfter=8))
styles.add(ParagraphStyle('HeadingReport', parent=styles['BodyReport'], fontName='VeraBold', fontSize=15, leading=20, spaceBefore=16, spaceAfter=9, keepWithNext=True))
styles.add(ParagraphStyle('SubReport', parent=styles['BodyReport'], fontName='VeraBold', fontSize=11, leading=16, spaceBefore=10, keepWithNext=True))
styles.add(ParagraphStyle('TableReport', parent=styles['BodyReport'], fontSize=7.6, leading=11, spaceAfter=0))
styles.add(ParagraphStyle('BulletReport', parent=styles['BodyReport'], leftIndent=13, firstLineIndent=0, bulletIndent=1))
styles.add(ParagraphStyle('CodeReport', fontName='Courier', fontSize=7.5, leading=10, backColor=SOFT, borderPadding=8, spaceBefore=7, spaceAfter=10))
styles.add(ParagraphStyle('CoverTitle', fontName='VeraBold', fontSize=31, leading=37, textColor=INK, spaceAfter=22))
styles.add(ParagraphStyle('CoverSub', parent=styles['BodyReport'], fontSize=14, leading=21, spaceAfter=24))
styles.add(ParagraphStyle('CaptionReport', parent=styles['BodyReport'], fontSize=8, leading=11, textColor=TEAL, spaceAfter=14))


def rich(text, source):
    text = escape(text)
    def link(match):
        title, target = match.groups()
        if not target.startswith(('https://', 'http://')):
            local, _, anchor = target.partition('#')
            path = (source.parent / local).resolve() if local else source
            try: target = 'https://github.com/komayl-dbouk/Equipment-Lending-System/blob/main/' + path.relative_to(ROOT).as_posix() + ('#' + anchor if anchor else '')
            except ValueError: return title
        return '<link color="#086457" href="' + target.replace('"', '%22') + '">' + title + '</link>'
    text = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', link, text)
    text = re.sub(r'\*\*([^*]+)\*\*', r'<b>\1</b>', text)
    text = re.sub(r'`([^`]+)`', r'<font name="Courier" size="8">\1</font>', text)
    return text


def arrow(drawing, x1, y1, x2, y2, label='', color=TEAL):
    drawing.add(Line(x1, y1, x2, y2, strokeColor=color, strokeWidth=1.2))
    direction = 1 if x2 >= x1 else -1
    drawing.add(Polygon([x2, y2, x2 - direction * 6, y2 + 3, x2 - direction * 6, y2 - 3], fillColor=color, strokeColor=color))
    if label: drawing.add(String((x1 + x2) / 2, y1 + 6, label, textAnchor='middle', fontName='Vera', fontSize=7.2, fillColor=INK))


def diagram(kind):
    if kind == 'classDiagram':
        d = Drawing(WIDTH, 216)
        classes = [('Student', ['id: Long', 'name: String', 'email: String']), ('Loan', ['id: Long', 'borrowingDate: LocalDate', 'dueDate: LocalDate', 'returnDate: LocalDate?']), ('Equipment', ['id: Long', 'inventoryCode: String', 'name: String', 'category: String'])]
        for i, (name, fields) in enumerate(classes):
            x = i * 165
            d.add(Rect(x, 45, 147, 135, fillColor=colors.white, strokeColor=TEAL, strokeWidth=1))
            d.add(Rect(x, 150, 147, 30, fillColor=TEAL, strokeColor=TEAL))
            d.add(String(x + 73, 160, name, textAnchor='middle', fontName='VeraBold', fontSize=10, fillColor=colors.white))
            for j, field in enumerate(fields): d.add(String(x + 8, 132 - j * 18, field, fontName='Vera', fontSize=8, fillColor=INK))
        d.add(Line(73, 45, 73, 22, strokeColor=TEAL)); d.add(Line(73, 22, 238, 22, strokeColor=TEAL)); d.add(Line(238, 22, 238, 45, strokeColor=TEAL))
        d.add(String(78, 31, '1', fontName='Vera', fontSize=8)); d.add(String(211, 31, '0..*', fontName='Vera', fontSize=8))
        d.add(Line(403, 45, 403, 7, strokeColor=TEAL)); d.add(Line(403, 7, 254, 7, strokeColor=TEAL)); d.add(Line(254, 7, 254, 45, strokeColor=TEAL))
        d.add(String(384, 16, '1', fontName='Vera', fontSize=8)); d.add(String(264, 16, '0..*', fontName='Vera', fontSize=8))
        return d
    if kind == 'sequenceDiagram':
        d = Drawing(WIDTH, 240)
        for x, name in [(48, 'Staff'), (176, 'Browser'), (304, 'API / Service'), (432, 'PostgreSQL')]:
            d.add(Rect(x - 45, 208, 90, 25, fillColor=SOFT, strokeColor=TEAL))
            d.add(String(x, 217, name, textAnchor='middle', fontName='VeraBold', fontSize=8, fillColor=INK))
            d.add(Line(x, 20, x, 208, strokeColor=colors.HexColor('#9aaca2'), strokeDashArray=[3, 3]))
        for x1, x2, y, text in [(48, 176, 188, 'Select details'), (176, 304, 164, 'Verify references'), (48, 176, 140, 'Confirm review'), (176, 304, 116, 'POST exact IDs / dates'), (304, 432, 92, 'Lock, validate, commit'), (432, 304, 68, 'Committed DTO or conflict'), (304, 176, 44, 'Authoritative outcome'), (176, 48, 20, 'Confirm and refresh')]: arrow(d, x1, y, x2, y, text)
        return d
    d = Drawing(WIDTH, 155)
    boxes = [(0, 'React / Nginx frontend', ['Separate frontend image', 'Browser: tab-memory access']), (166, 'Spring backend image', ['DTO / service / repository', 'Transactions and security']), (332, 'PostgreSQL', ['Flyway schema owner', 'Locks and constraints'])]
    for x, title, body in boxes:
        d.add(Rect(x, 45, 147, 80, rx=8, fillColor=SOFT, strokeColor=TEAL))
        d.add(String(x + 73, 104, title, textAnchor='middle', fontName='VeraBold', fontSize=8.3, fillColor=INK))
        for j, text in enumerate(body): d.add(String(x + 73, 82 - 14 * j, text, textAnchor='middle', fontName='Vera', fontSize=7, fillColor=INK))
    arrow(d, 147, 85, 166, 85); arrow(d, 313, 85, 332, 85)
    d.add(String(WIDTH / 2, 16, 'One same-origin UI/API delivery boundary; business data remains staff-protected.', textAnchor='middle', fontName='Vera', fontSize=8, fillColor=TEAL))
    return d


def footer(canvas, doc):
    if doc.page > 1:
        canvas.setStrokeColor(TEAL); canvas.line(58, 802, 537, 802)
        canvas.setFont('Vera', 7); canvas.setFillColor(TEAL); canvas.drawString(58, 813, 'EQUIPMENT LENDING SYSTEM  /  SOFTWARE ENGINEERING')
    canvas.setFont('Vera', 7); canvas.setFillColor(INK); canvas.drawString(58, 30, 'Engineering evidence, source and human decisions kept distinct')
    canvas.drawRightString(537, 30, str(doc.page))


def render(source, destination):
    source, destination = source.resolve(), destination.resolve()
    destination.parent.mkdir(parents=True, exist_ok=True)
    text = source.read_text(encoding='utf-8')
    cover_logo = re.search(r'^!\[USJ logo\]\(([^)]+)\)\s*$', text, re.MULTILINE)
    story = [Spacer(1, 22 if cover_logo else 90)]
    if cover_logo:
        logo_path = (source.parent / cover_logo[1]).resolve()
        logo_width, logo_height = ImageReader(str(logo_path)).getSize()
        logo = Image(str(logo_path), width=260, height=260 * logo_height / logo_width)
        logo.hAlign = 'LEFT'
        story.extend([logo, Spacer(1, 28)])
    story.extend([Paragraph('CAMPUS EQUIPMENT<br/>LENDING SYSTEM', styles['CoverTitle']), Paragraph('Software engineering project report', styles['CoverSub']), Paragraph('Hussein Chreif · Mostafa Younes<br/>Komayl Dbouk · Hussein Chalhoub', styles['CoverSub']), Spacer(1, 22), Paragraph('A staff web application built through iterative requirements, object-oriented design, reviewed agentic implementation and independent verification.', styles['BodyReport']), Spacer(1, 20), Paragraph('<link color="#086457" href="https://github.com/komayl-dbouk/Equipment-Lending-System">GitHub repository: komayl-dbouk/Equipment-Lending-System</link>', styles['BodyReport']), Paragraph('One Moodle PDF plus the repository. Human acceptance and the actual submission receipt remain separate from automated test evidence.', styles['CaptionReport']), PageBreak()])
    lines = text.splitlines(); index = 0
    while index < len(lines):
        line = lines[index].strip(); index += 1
        if not line or line.startswith('# ') or (cover_logo and line == cover_logo[0].strip()): continue
        if line.startswith('```'):
            language = line[3:]; block = []
            while index < len(lines) and not lines[index].strip().startswith('```'): block.append(lines[index]); index += 1
            index += 1
            if language == 'mermaid':
                kind = next((x.strip() for x in block if x.strip()), 'graph')
                story.append(KeepTogether([diagram(kind), Paragraph('Model summary; detailed source models and decisions are linked in the report.', styles['CaptionReport'])]))
            else: story.append(Preformatted('\n'.join(textwrap.fill(x, 94, replace_whitespace=False) for x in block), styles['CodeReport']))
            continue
        if line.startswith('|'):
            rows = []
            while True:
                if not re.match(r'^\|[\s:|\-]+\|$', line): rows.append([Paragraph(rich(cell.strip(), source), styles['TableReport']) for cell in line.strip('|').split('|')])
                if index >= len(lines) or not lines[index].strip().startswith('|'): break
                line = lines[index].strip(); index += 1
            count = max(map(len, rows)); rows = [row + [''] * (count - len(row)) for row in rows]
            table = Table(rows, colWidths=[WIDTH / count] * count, repeatRows=1, hAlign='LEFT')
            table.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, 0), SOFT), ('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LINEBELOW', (0, 0), (-1, 0), .7, TEAL), ('LINEBELOW', (0, 1), (-1, -1), .3, colors.HexColor('#dce3da')), ('LEFTPADDING', (0, 0), (-1, -1), 7), ('RIGHTPADDING', (0, 0), (-1, -1), 7), ('TOPPADDING', (0, 0), (-1, -1), 7), ('BOTTOMPADDING', (0, 0), (-1, -1), 7)]))
            story.extend([table, Spacer(1, 12)]); continue
        if line.startswith('!['):
            match = re.match(r'!\[([^\]]*)\]\(([^)]+)\)', line)
            if match:
                path = (source.parent / match[2]).resolve(); width, height = ImageReader(str(path)).getSize()
                scale = min(WIDTH / width, 530 / height)
                story.extend([Image(str(path), width * scale, height * scale), Paragraph(escape(match[1]), styles['CaptionReport'])]); continue
        if line.startswith('## '): story.append(Paragraph(rich(line[3:], source), styles['HeadingReport'])); continue
        if line.startswith('### '): story.append(Paragraph(rich(line[4:], source), styles['SubReport'])); continue
        if line.startswith('- '): story.append(Paragraph(rich(line[2:], source), styles['BulletReport'], bulletText='•')); continue
        paragraph = [line]
        while index < len(lines) and lines[index].strip() and not re.match(r'^(#|\||```|- |!\[)', lines[index].strip()): paragraph.append(lines[index].strip()); index += 1
        story.append(Paragraph(rich(' '.join(paragraph), source), styles['BodyReport']))
    story.extend([Spacer(1, 16), Paragraph('Report source integrity', styles['SubReport']), Paragraph('Canonical Markdown SHA-256: ' + hashlib.sha256(source.read_bytes().replace(b'\r\n', b'\n')).hexdigest(), styles['CaptionReport'])])
    temporary = destination.with_suffix('.render.pdf')
    SimpleDocTemplate(str(temporary), pagesize=(595, 842), leftMargin=58, rightMargin=58, topMargin=57, bottomMargin=54, title='Equipment Lending System — Software Engineering Report', author='Equipment Lending System team', invariant=1).build(story, onFirstPage=footer, onLaterPages=footer)
    reader = PdfReader(temporary); writer = PdfWriter()
    for page in reader.pages: writer.add_page(page)
    writer.add_metadata({'/Title': 'Equipment Lending System - Software Engineering Report', '/Author': 'Hussein Chreif, Mostafa Younes, Komayl Dbouk, Hussein Chalhoub', '/Subject': 'Canonical engineering report for Moodle'})
    with destination.open('wb') as stream: writer.write(stream)
    temporary.unlink()
    print(f'Rendered {len(reader.pages)} pages: {destination.relative_to(ROOT)}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, default=ROOT / 'reports/final-report.md')
    parser.add_argument('--output', type=Path, default=ROOT / 'output/pdf/equipment-lending-report.pdf')
    args = parser.parse_args(); render(args.source, args.output)
