import json, os, chess, chess.polyglot, collections, time
ops=json.load(open('openings.json',encoding='utf-8'))['openings']
books=[os.path.join(os.environ['TEMP'],n) for n in ('komodo.bin','gm2001.bin','rodent.bin')]
readers=[chess.polyglot.open_reader(b) for b in books]

def best_move(b):
    for r in readers:
        best=None
        for e in r.find_all(b):
            if best is None or e.weight>best.weight:
                best=e
        if best is not None: return best
    return None

def extend(moves,T):
    b=chess.Board()
    for san in moves: b.push_san(san)
    line=list(moves)
    while len(line)<T and not b.is_game_over():
        e=best_move(b)
        if e is None: break
        san=b.san(e.move); b.push(e.move); line.append(san)
    return line

for T in (16,20,24):
    t=time.time(); lens=[]; reach=0; changed=0; short=0
    for o in ops:
        e=extend(o['moves'],T)
        lens.append(len(e)); reach += len(e)>=T; changed += len(e)>len(o['moves']); short += len(e)<=7
    print('T=',T,'reach',reach,'changed',changed,'<=7',short,'avg',round(sum(lens)/len(lens),1),'sec',round(time.time()-t,1))
    c=collections.Counter(lens)
    print('  lens 1-10:', [c.get(i,0) for i in range(1,11)], 'max', max(lens))
