import json, collections
ops=json.load(open('openings.json',encoding='utf-8'))['openings']
children={}
for o in ops:
    for i in range(len(o['moves'])):
        node=tuple(o['moves'][:i])
        children.setdefault(node, collections.Counter())[o['moves'][i]] += 1

def extend(moves, T):
    line=list(moves)
    while len(line)<T:
        node=tuple(line)
        cnt=children.get(node)
        if not cnt: break
        best=max(cnt.items(), key=lambda kv:(kv[1], kv[0]))
        line.append(best[0])
    return line

for T in (12,16,20,24):
    lens=[]; reach=0; changed=0
    for o in ops:
        e=extend(o['moves'],T)
        lens.append(len(e))
        if len(e)>=T: reach+=1
        if len(e)>len(o['moves']): changed+=1
    print('T=',T,'reached',reach,'/',len(ops),'changed',changed,'avg',round(sum(lens)/len(lens),1))
    c=collections.Counter(lens)
    print('  still <=6:', sum(1 for l in lens if l<=6), ' <=10:', sum(1 for l in lens if l<=10))
