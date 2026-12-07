import json, os, chess, chess.polyglot, collections
ops=json.load(open('openings.json',encoding='utf-8'))['openings']
books=[os.path.join(os.environ['TEMP'],n) for n in ('komodo.bin','gm2001.bin','rodent.bin')]
readers=[chess.polyglot.open_reader(b) for b in books]
def best_move(b):
    for r in readers:
        best=None
        for e in r.find_all(b):
            if best is None or e.weight>best.weight: best=e
        if best is not None: return best
    return None
def extend(moves,T=20):
    b=chess.Board()
    for san in moves: b.push_san(san)
    line=list(moves)
    while len(line)<T and not b.is_game_over():
        e=best_move(b)
        if e is None: break
        line.append(b.san(e.move)); b.push(e.move)
    return line
short=collections.Counter()
examples={}
for o in ops:
    e=extend(o['moves'])
    if len(e)<=7:
        short[o['eco']]+=1
        examples.setdefault(o['eco'],[]).append((len(e),o['name']))
print('by volume:', {v: sum(n for k,n in short.items() if k[0]==v) for v in 'ABCDE'})
for eco in sorted(examples):
    print(eco, examples[eco][:3])
