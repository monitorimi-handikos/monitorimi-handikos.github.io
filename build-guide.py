"""Build the Albanian PDF and Word manuals from the checked-in HTML guide.
Requires: python-docx, reportlab, lxml. Run: python3 build-guide.py
"""
from pathlib import Path
from html import escape
import re
from lxml import html, etree
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from reportlab.pdfgen import canvas
from reportlab.platypus import BaseDocTemplate, Frame, PageTemplate, Paragraph, Spacer, PageBreak, Table, TableStyle, KeepTogether
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.pagesizes import A4
ROOT=Path(__file__).resolve().parent
TREE=html.fromstring((ROOT/'udhezuesi.html').read_text())
CHAPTERS=TREE.xpath('//section[contains(@class,"chapter")]')
BLUE='#0879bf';CYAN='#229deb';SLATE='#435061'
for name,file in [('Karla','karla-regular.ttf'),('KarlaBold','karla-bold.ttf'),('Montserrat','montserrat-regular.ttf'),('MontserratBold','montserrat-bold.ttf')]:pdfmetrics.registerFont(TTFont(name,str(ROOT/file)))
pdfmetrics.registerFontFamily('Karla',normal='Karla',bold='KarlaBold',italic='Karla',boldItalic='KarlaBold')
pdfmetrics.registerFontFamily('Montserrat',normal='Montserrat',bold='MontserratBold',italic='Montserrat',boldItalic='MontserratBold')
styles=getSampleStyleSheet()
for name in ['Normal','BodyText']:
 styles[name].fontName='Karla';styles[name].fontSize=10;styles[name].leading=15;styles[name].textColor=colors.HexColor(SLATE);styles[name].spaceAfter=8
styles.add(ParagraphStyle('Chapter',fontName='MontserratBold',fontSize=20,leading=27,textColor=colors.HexColor(SLATE),spaceAfter=20,keepWithNext=True))
styles.add(ParagraphStyle('Subheading',fontName='MontserratBold',fontSize=11.5,leading=17,textColor=colors.HexColor(BLUE),spaceBefore=13,spaceAfter=8,keepWithNext=True))
styles.add(ParagraphStyle('CoverTitle',fontName='MontserratBold',fontSize=31,leading=40,textColor=colors.HexColor(SLATE),spaceAfter=26))
styles.add(ParagraphStyle('CoverSub',fontName='Montserrat',fontSize=17,leading=25,textColor=colors.HexColor(BLUE),spaceAfter=20))
styles.add(ParagraphStyle('TableCell',parent=styles['BodyText'],fontSize=9,leading=13,spaceAfter=0))
styles.add(ParagraphStyle('TableHead',parent=styles['TableCell'],fontName='KarlaBold',textColor=colors.white))
styles.add(ParagraphStyle('Note',parent=styles['BodyText'],backColor=colors.HexColor('#edf7ff'),borderPadding=10,spaceBefore=10,spaceAfter=16))
styles.add(ParagraphStyle('TOCEntry',fontName='Karla',fontSize=10,leading=15,spaceBefore=9,textColor=colors.HexColor(SLATE)))
def txt(el):return ' '.join(el.text_content().split())
def inline(el):
 s=etree.tostring(el,encoding='unicode',method='html')
 s=s[s.find('>')+1:s.rfind('</')]
 s=re.sub(r'<(/?)strong>',r'<\1b>',s)
 s=re.sub(r'<br\s*/?>','<br/>',s)
 return s
class ManualPDF(BaseDocTemplate):
 def afterFlowable(self,f):
  if getattr(f,'toc_id',None):
   title=f.getPlainText();self.canv.bookmarkPage(f.toc_id);self.canv.addOutlineEntry(title,f.toc_id,0,False);self.notify('TOCEntry',(0,title,self.page,f.toc_id))
def page_decor(c,doc):
 w,h=A4;c.saveState();c.setFillColor(colors.HexColor(CYAN));c.rect(0,h-6,w,6,fill=1,stroke=0)
 if doc.page==1:
  c.drawImage(str(ROOT/'handikos-national-logo.png'),48,h-142,width=245,height=72,mask='auto',preserveAspectRatio=True)
 else:
  c.drawImage(str(ROOT/'handikos-logo.png'),45,h-58,width=117,height=30,mask='auto',preserveAspectRatio=True)
  c.setFont('Karla',8);c.setFillColor(colors.HexColor(SLATE));c.drawRightString(w-45,h-42,'HANDIKOS FERIZAJ · UDHËZUESI I PËRDORIMIT')
 c.setStrokeColor(colors.HexColor('#e0e6ec'));c.line(45,42,w-45,42);c.setFont('Karla',8);c.setFillColor(colors.HexColor('#637285'));c.drawString(45,28,'Monitorimi dhe vlerësimi · Versioni 1.2');c.drawRightString(w-45,28,f'{doc.page}');c.restoreState()
pdf=ManualPDF(str(ROOT/'Udhezuesi_Handikos_Ferizaj.pdf'),pagesize=A4,leftMargin=45,rightMargin=45,topMargin=86,bottomMargin=58,title='Udhëzuesi i përdorimit — Handikos Ferizaj',author='Handikos Ferizaj')
pdf.addPageTemplates(PageTemplate(id='manual',frames=Frame(45,58,A4[0]-90,A4[1]-144,id='body',leftPadding=0,rightPadding=0,topPadding=0,bottomPadding=0),onPage=page_decor))
flow=[Spacer(1,95),Paragraph('Platforma e monitorimit dhe vlerësimit',styles['CoverTitle']),Paragraph('Udhëzuesi i përdorimit për Handikos Ferizaj',styles['CoverSub']),Paragraph('Pajisjet asistive · Anëtarësia dhe pagesat · Marrëveshjet · Aktivitetet · Raportet · Administrimi',styles['BodyText']),Spacer(1,25),Paragraph('https://monitorimi-handikos.github.io/',styles['Subheading']),Paragraph('Versioni 1.2 · 11 dhjetor 2026',styles['BodyText']),Spacer(1,25),Paragraph('Udhëzime hap pas hapi për stafin. Shembujt janë ilustrues dhe nuk krijojnë regjistrime në aplikacion.',styles['Note']),PageBreak(),Paragraph('Përmbajtja',styles['Chapter'])]
toc=TableOfContents();toc.levelStyles=[styles['TOCEntry']];flow.extend([toc,PageBreak()])
for chapter_index,chapter in enumerate(CHAPTERS):
 title=chapter.find('h2');heading=Paragraph(escape(txt(title)),styles['Chapter']);heading.toc_id=chapter.get('id');flow.append(heading)
 for el in chapter:
  if el.tag=='h2':continue
  if el.tag=='h3':flow.append(Paragraph(escape(txt(el)),styles['Subheading']))
  elif el.tag=='p':flow.append(Paragraph(inline(el),styles['Note'] if 'callout' in el.get('class','') else styles['BodyText']))
  elif el.tag in ['ul','ol']:
   for i,li in enumerate(el.findall('li'),1):flow.append(Paragraph((f'<b>{i}.</b> ' if el.tag=='ol' else '• ')+inline(li),styles['BodyText']))
  elif el.tag=='table':
   rows=[]
   for tr in el.xpath('.//tr'):
    rows.append([Paragraph(inline(cell),styles['TableHead'] if cell.tag=='th' else styles['TableCell'])for cell in tr])
   n=len(rows[0]);width=A4[0]-90;colwidths=[width*.31,width*.69]if n==2 else [width*.52]+[width*.48/(n-1)]*(n-1)
   t=Table(rows,colWidths=colwidths,repeatRows=1,hAlign='LEFT')
   t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),colors.HexColor(BLUE)),('VALIGN',(0,0),(-1,-1),'TOP'),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,colors.HexColor('#f4f8fc')]),('LINEBELOW',(0,0),(-1,-1),.35,colors.HexColor('#dfe7ee')),('LEFTPADDING',(0,0),(-1,-1),9),('RIGHTPADDING',(0,0),(-1,-1),9),('TOPPADDING',(0,0),(-1,-1),8),('BOTTOMPADDING',(0,0),(-1,-1),8)]));flow.extend([t,Spacer(1,12)])
 if chapter_index<len(CHAPTERS)-1:flow.append(PageBreak())
pdf.multiBuild(flow)
# Native, editable Word copy with the same chapter content.
doc=Document();sec=doc.sections[0];sec.top_margin=Inches(.75);sec.bottom_margin=Inches(.7);sec.left_margin=Inches(.75);sec.right_margin=Inches(.75)
doc.core_properties.title='Udhëzuesi i përdorimit — Handikos Ferizaj';doc.core_properties.author='Handikos Ferizaj';doc.core_properties.subject='Platforma e monitorimit dhe vlerësimit';doc.core_properties.keywords='Handikos Ferizaj, monitorimi, vlerësimi, udhëzues'
normal=doc.styles['Normal'];normal.font.name='Karla';normal.font.size=Pt(11);normal.font.color.rgb=RGBColor.from_string('435061');normal.paragraph_format.space_after=Pt(8)
lang=OxmlElement('w:lang');lang.set(qn('w:val'),'sq-AL');normal.element.get_or_add_rPr().append(lang)
for name,size in [('Title',29),('Heading 1',21),('Heading 2',14)]:doc.styles[name].font.name='Montserrat';doc.styles[name].font.size=Pt(size);doc.styles[name].font.color.rgb=RGBColor.from_string('0879BF')
head=sec.header.paragraphs[0];head.add_run().add_picture(str(ROOT/'handikos-logo.png'),width=Inches(1.65))
foot=sec.footer.paragraphs[0];foot.add_run('Handikos Ferizaj · Monitorimi dhe vlerësimi     |     ');field=OxmlElement('w:fldSimple');field.set(qn('w:instr'),'PAGE');foot._p.append(field)
doc.add_paragraph('HANDIKOS FERIZAJ','Subtitle');doc.add_heading('Platforma e monitorimit dhe vlerësimit',0);doc.add_paragraph('Udhëzuesi i përdorimit për stafin','Subtitle');doc.add_paragraph('https://monitorimi-handikos.github.io/');doc.add_paragraph('Versioni 1.2 · 11 dhjetor 2026');doc.add_paragraph('Udhëzime hap pas hapi për të gjitha veçoritë e aplikacionit. Shembujt janë ilustrues dhe nuk krijojnë regjistrime.');doc.add_page_break();doc.add_heading('Përmbajtja',1)
for chapter in CHAPTERS:doc.add_paragraph(txt(chapter.find('h2')))
doc.add_page_break()
def add_inline(par,el):
 if el.text:par.add_run(el.text)
 for child in el:
  if child.tag=='br':par.add_run().add_break()
  else:
   run=par.add_run(child.text_content());run.bold=child.tag in ['strong','b']
  if child.tail:par.add_run(child.tail)
for ix,chapter in enumerate(CHAPTERS):
 doc.add_heading(txt(chapter.find('h2')),1)
 for el in chapter:
  if el.tag=='h2':continue
  if el.tag=='h3':doc.add_heading(txt(el),2)
  elif el.tag=='p':add_inline(doc.add_paragraph(),el)
  elif el.tag in ['ul','ol']:
   for i,li in enumerate(el.findall('li'),1):
    par=doc.add_paragraph(style='List Number' if el.tag=='ol' else 'List Bullet');add_inline(par,li)
  elif el.tag=='table':
   rows=el.xpath('.//tr');table=doc.add_table(rows=0,cols=len(rows[0]));table.style='Light Shading Accent 1'
   for tr in rows:
    cells=table.add_row().cells
    for i,cell in enumerate(tr):
     cells[i].text=txt(cell)
     if cell.tag=='th':
      for run in cells[i].paragraphs[0].runs:run.bold=True
   # Repeat the table header on subsequent pages.
   repeat=OxmlElement('w:tblHeader');table.rows[0]._tr.get_or_add_trPr().append(repeat)
 if ix<len(CHAPTERS)-1:doc.add_page_break()
doc.save(ROOT/'Udhezuesi_Handikos_Ferizaj.docx')
print({'chapters':len(CHAPTERS),'words':len(TREE.text_content().split()),'pdf_bytes':(ROOT/'Udhezuesi_Handikos_Ferizaj.pdf').stat().st_size,'docx_bytes':(ROOT/'Udhezuesi_Handikos_Ferizaj.docx').stat().st_size})
