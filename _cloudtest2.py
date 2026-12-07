import json, os, time, urllib.request, urllib.parse, urllib.error, chess
ops=json.load(open('openings.json',encoding='utf-8'))['openings']
short=[o for o in ops if len(o['moves'])<=2][:8]
def get(fen):
    url='https://lichess.org/api/cloud-eval?fen='+urllib.parse.quote(fen)+'&multiPv=1'
    req=urllib.request.Request(url, headers={'User-Agent':'opening-lab/1.0'})
    with urllib.request.urlopen(req, timeout=15) as r: return json.load(r)
for o in short:
    b=chess.Board()
    for s in o['moves']: b.push_san(s)
    t=time.time()
    try:
        d=get(b.fen()); pv=d['pvs'][0]['moves'].split()
        print('OK', round(time.time()-t,2), 'pv', len(pv), o['name'][:30])
    except urllib.error.HTTPError as e:
        print('HTTP', e.code, round(time.time()-t,2), o['name'][:30])
    time.sleep(0.6)
