import csv,json,pathlib,collections,shutil
root=pathlib.Path(__file__).resolve().parents[1]
source=root/'dictionary-source/ecdict.csv'
out=root/'public/dictionary';out.mkdir(parents=True,exist_ok=True)
shards=collections.defaultdict(dict)
with source.open(encoding='utf-8-sig',newline='') as f:
 for r in csv.DictReader(f):
  w=r['word'].strip().lower()
  if not w or not w[0].isascii() or not w[0].isalpha(): continue
  key=w[:2] if len(w)>1 and w[1].isascii() and w[1].isalpha() else w[0]+'_'
  shards[key][w]=[r.get('phonetic',''),r.get('translation','').replace('\\n','\n')]
for key,entries in shards.items():
 (out/(key+'.json')).write_text(json.dumps(entries,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
shutil.copy(root/'dictionary-source/LICENSE',out/'LICENSE.txt')
(out/'manifest.json').write_text(json.dumps({'source':'https://github.com/skywind3000/ECDICT','entries':sum(map(len,shards.values())),'shards':len(shards)}),encoding='utf-8')
print(sum(map(len,shards.values())),'entries',len(shards),'shards')
