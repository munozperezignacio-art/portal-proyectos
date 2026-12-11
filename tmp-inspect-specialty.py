import openpyxl, json, sys
sys.stdout.reconfigure(encoding='utf-8')
from pathlib import Path
for name in ['Avance-IP Ed Lonco Rev01.xlsx','RG-OP-01-02 Protocolo Entrega pila-1.xlsx','RG-OP-12-01 Protocolo Topografico.xlsx']:
    book = openpyxl.load_workbook(Path('C:/Users/ignac/Downloads')/name, read_only=True, data_only=True)
    print('FILE',name)
    print('TABS',book.sheetnames)
    for sheet in book:
        if name.startswith('Avance') and sheet.title not in ['AVANCE','DISEÑO']: continue
        if not name.startswith('Avance') and sheet != book.worksheets[0]: continue
        print('SHEET',sheet.title,sheet.max_row,sheet.max_column)
        shown=0
        for row in sheet.iter_rows():
            cells=[f'{c.coordinate}={str(c.value)[:160]}' for c in row if c.value is not None]
            if cells:
                print(' | '.join(cells[:22]))
                shown+=1
            if shown >= (6 if name.startswith('Avance') else 65): break
    book.close()
