import sys,json,pdfplumber
result={}
for kind in ['ejecucion','topografia']:
 with pdfplumber.open('tmp/specialty-pdf/clean-'+kind+'.pdf') as doc:
  result[kind]=[]
  for p in doc.pages:
   edges=p.edges
   result[kind].append({'page':[p.width,p.height],'box':[min(e['x0'] for e in edges),min(e['top'] for e in edges),max(e['x1'] for e in edges),max(e['bottom'] for e in edges)]})
print(json.dumps(result))
