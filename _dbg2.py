import json, os, chess, chess.polyglot
ops=json.load(open('openings.json',encoding='utf-8'))['openings']
tmp=os.environ['TEMP']
for o in ops:
    if o['name']=='Скандинавская защита':
        print(o['id'], o['eco'], len(o['moves']), o['moves'])
