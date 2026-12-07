import json, os, chess, chess.polyglot, collections, time
ops=json.load(open('openings.json',encoding='utf-8'))['openings']
book=os.path.join(os.environ['TEMP'],'gm2001.bin')
reader=chess.polyglot.open_reader(book)

def extend(moves,T):
    b=chess.Board()
    for san in moves:
        b.push_san(san)
    line=list(moves)
    while len(line)<T and not b.is_game_over():
        best=None
        for e in reader.find_all(b):
            if best is None or e.weight>best.weight:
                best=e
        if best is None:
            break
        san=b.san(best.move)
        b.push(best.move)
        line.append(san)
    return line

for T in (16,20,24):
    t=time.time(); lens=[]; reach=0; changed=0; short=0
    for o in ops:
        e=extend(o['moves'],T)
        lens.append(len(e))
        reach += len(e)>=T
        changed += len(e)>len(o['moves'])
        short += len(e)<=7
    print('T=',T,'reach',reach,'changed',changed,'<=7',short,'avg',round(sum(lens)/len(lens),1),'sec',round(time.time()-t,1))
    c=collections.Counter(lens)
    print(' ', sorted(c.items())[:12], '... max', max(lens))
