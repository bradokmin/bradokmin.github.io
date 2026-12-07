import json, os, chess, chess.polyglot, collections, time
ops=json.load(open('openings.json',encoding='utf-8'))['openings']
tmp=os.environ['TEMP']
paths=[
 os.path.join(tmp,'komodo.bin'),
 os.path.join(tmp,'ck','codekiddy.bin'),
 os.path.join(tmp,'gm2001.bin'),
 os.path.join(tmp,'perf','Performance.bin'),
 os.path.join(tmp,'rodent.bin'),
 os.path.join(tmp,'DCbook_large','DCbook_large.bin'),
 os.path.join(tmp,'Bookck','Book-ck.bin'),
 os.path.join(tmp,'gavibook','gavibook.bin'),
 os.path.join(tmp,'KomodoVariety','KomodoVariety.bin'),
 os.path.join(tmp,'Elo2400','Elo2400.bin'),
 os.path.join(tmp,'finalbook','final-book.bin'),
 os.path.join(tmp,'baron30','baron30.bin'),
 os.path.join(tmp,'varied','varied.bin'),
]
readers=[chess.polyglot.open_reader(p) for p in paths]
def best_move(b):
    for r in readers:
        best=None
        for e in r.find_all(b):
            if best is None or e.weight>best.weight: best=e
        if best is not None: return best
    return None
def extend(moves,T=22):
    b=chess.Board()
    for san in moves: b.push_san(san)
    line=list(moves)
    while len(line)<T and not b.is_game_over():
        e=best_move(b)
        if e is None: break
        line.append(b.san(e.move)); b.push(e.move)
    return line
for T in (20,24):
    t=time.time(); lens=[]; reach=0; short=0
    for o in ops:
        e=extend(o['moves'],T); lens.append(len(e)); reach += len(e)>=T; short += len(e)<=7
    print('T=',T,'reach',reach,'<=7',short,'avg',round(sum(lens)/len(lens),1),'sec',round(time.time()-t,1))
    c=collections.Counter(lens); print('  1-10:',[c.get(i,0) for i in range(1,11)])
# show remaining <=7
print('--- remaining <=7 ---')
n=0
for o in ops:
    e=extend(o['moves'],20)
    if len(e)<=7:
        n+=1
        if n<=40: print(len(e), o['eco'], o['name'], '|', o['nameEn'])
print('total',n)
