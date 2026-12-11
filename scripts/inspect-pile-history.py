import sys, json, collections
from openpyxl import load_workbook
sys.stdout.reconfigure(encoding='utf-8')
book=load_workbook(sys.argv[1],read_only=True,data_only=True)
groups=collections.Counter()
keys=collections.Counter()
for row in book['AVANCE'].iter_rows(min_row=4,values_only=True):
    if row[2] is None or row[3] is None or row[4] is None: continue
    groups[(row[2].strftime('%Y-%m-%d'),str(row[4]))]+=1
    keys[(str(row[4]),str(row[3]))]+=1
print(json.dumps({'days':[{'fecha':d,'etapa':s,'pilas':n} for (d,s),n in sorted(groups.items())],'duplicates':[{'etapa':s,'pila':p,'count':n} for (s,p),n in keys.items() if n>1]},ensure_ascii=False))
