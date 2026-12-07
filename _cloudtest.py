import json, os, time, urllib.request, urllib.parse, chess, chess.polyglot
ops=json.load(open('openings.json',encoding='utf-8'))['openings']
tmp=os.environ['TEMP']
# choose a few very short lines
short=[o for o in ops if len(o['moves'])<=3][:8]
for o in short:
    b=chess.Board()
    for san in o['moves']: b.push_san(san)
    fen=b.fen()
    url='https://lichess.org/api/cloud-eval?fen='+urllib.parse.quote(fen)+'&multiPv=1'
    t=time.time()
    try:
        with urllib.request.urlopen(url, timeout=20) as r:
            data=json.load(r)
        pv=data['pvs'][0]['moves'].split()
        print(o['eco'], len(o['moves']), 'OK', round(time.time()-t,2),'s pv',len(pv), data['depth'], '|', o['name'][:40])
    except Exception as e:
        print(o['eco'], len(o['moves']), 'ERR', round(time.time()-t,2), type(e).__name__, e)
