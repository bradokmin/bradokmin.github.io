import json, collections
ops=json.load(open('openings.json',encoding='utf-8'))['openings']
lens=[len(o['moves']) for o in ops]
print('min',min(lens),'max',max(lens),'avg',round(sum(lens)/len(lens),1))
c=collections.Counter(lens)
for k in sorted(c): print(k, c[k])
print('short <=6:', sum(1 for l in lens if l<=6))
print('long >=16:', sum(1 for l in lens if l>=16))
for o in ops[:15]: print(o['eco'], len(o['moves']), o['name'])
