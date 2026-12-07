import json, os, chess, chess.polyglot
ops=json.load(open('openings.json',encoding='utf-8'))['openings']
tmp=os.environ['TEMP']
o=[x for x in ops if x['name']=='Скандинавская защита'][0]
print(o['eco'], o['moves'], o['nameEn'])
b=chess.Board()
for san in o['moves']: b.push_san(san)
print(b.fen())
r=chess.polyglot.open_reader(os.path.join(tmp,'komodo.bin'))
print('komodo entries:', [(e.move.uci(), e.weight) for e in r.find_all(b)])
r2=chess.polyglot.open_reader(os.path.join(tmp,'gm2001.bin'))
print('gm entries:', [(e.move.uci(), e.weight) for e in r2.find_all(b)])
print('legal:', [b.san(m) for m in b.legal_moves][:10])
