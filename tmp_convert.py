from docx import Document
from docx.shared import Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH
import pypdfium2 as pdf
from pathlib import Path
out=Path('output/documents'); out.mkdir(parents=True,exist_ok=True)
page=pdf.PdfDocument(r'C:\Users\ignac\Downloads\Poder simple essbio.pdf')[0]
im=page.render(scale=3).to_pil()
im.crop((int(323*3),int(581*3),int(441*3),int(638*3))).save('signature.png')
d=Document(); s=d.sections[0]
s.page_width=Pt(597.2); s.page_height=Pt(792)
s.top_margin=Pt(110); s.bottom_margin=Pt(60); s.left_margin=Pt(93); s.right_margin=Pt(80)
style=d.styles['Normal']; style.font.name='Calibri'; style.font.size=Pt(20)
style.paragraph_format.space_after=Pt(0)
p=d.add_paragraph('ENERO 2022'); p.alignment=WD_ALIGN_PARAGRAPH.RIGHT; p.runs[0].font.size=Pt(16); p.paragraph_format.space_after=Pt(61)
p=d.add_paragraph('PODER SIMPLE','Title'); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; p.paragraph_format.space_after=Pt(60)
r=p.runs[0]; r.font.name='Calibri'; r.font.size=Pt(18); r.font.color.rgb=__import__('docx').shared.RGBColor(0,0,0); r.underline=True
p=d.add_paragraph('Yo, Jorge Vera Hernández, Rut 7.940.624-4, domiciliado en: pasaje Rafael Ampuero n° 1.476 Población Manuel Montt, autorizo a don Ignacio Muñoz Pérez, Ingeniero Civil, para hacer tramitación de alcantarillado en mi propiedad, ubicada en: pasaje Rafael Ampuero n° 1.476 Dichato, comuna de Tomé.')
p.alignment=WD_ALIGN_PARAGRAPH.JUSTIFY; p.paragraph_format.line_spacing=Pt(31); p.paragraph_format.space_after=Pt(8)
p=d.add_paragraph('Con este poder, lo autorizo para hacer la tramitación pertinente.'); p.alignment=WD_ALIGN_PARAGRAPH.JUSTIFY; p.paragraph_format.line_spacing=Pt(31)
p=d.add_paragraph(); p.paragraph_format.left_indent=Pt(230); p.paragraph_format.line_spacing=1; p.add_run().add_picture('signature.png',width=Pt(118))
p=d.add_paragraph('Jorge Vera Hernández'); p.alignment=WD_ALIGN_PARAGRAPH.RIGHT; p.paragraph_format.space_after=Pt(16)
p=d.add_paragraph('Rut 7.940.624-4'); p.alignment=WD_ALIGN_PARAGRAPH.RIGHT
d.save(out/'Poder simple essbio.docx')
