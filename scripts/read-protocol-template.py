import sys,json,zipfile
from openpyxl import load_workbook
sys.stdout.reconfigure(encoding='utf-8')
book=load_workbook(sys.argv[1],data_only=True)
for sheet in book.worksheets[:1]:
 print(json.dumps({'sheet':sheet.title,'print_area':str(sheet.print_area),'paper':sheet.page_setup.paperSize,'orientation':sheet.page_setup.orientation,'scale':sheet.page_setup.scale,'fit': [sheet.page_setup.fitToWidth,sheet.page_setup.fitToHeight],'margins':str(sheet.page_margins),'rows':{i:d.height for i,d in sheet.row_dimensions.items()},'columns':{i:d.width for i,d in sheet.column_dimensions.items()},'merges':[str(m) for m in sheet.merged_cells.ranges],'cells':[{'cell':c.coordinate,'value':str(c.value),'font':[c.font.name,c.font.sz,c.font.bold],'alignment':[c.alignment.horizontal,c.alignment.vertical,c.alignment.textRotation,c.alignment.wrap_text]} for row in sheet for c in row if c.value is not None],'images':[{'width':im.width,'height':im.height,'anchor':{'from':vars(im.anchor._from),'to':vars(im.anchor.to) if hasattr(im.anchor,'to') else None}} for im in sheet._images]},ensure_ascii=False))
book.close()
