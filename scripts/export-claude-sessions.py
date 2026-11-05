import json,sys,os,re
# Usage: python3 scripts/export-claude-sessions.py [src] [dst]
# ponytail: tool results skipped on purpose (repo is public; outputs may hold .env).
src=sys.argv[1] if len(sys.argv)>1 else os.path.expanduser("~/.claude/projects/-Users-ots-Documents-Projects-Personal-Thanawya-Helwa")
dst=sys.argv[2] if len(sys.argv)>2 else "docs/ai-sessions"
HOME=os.path.expanduser('~')
def scrub(s): return s.replace(HOME,'~')
for f in sorted(os.listdir(src)):
    if not f.endswith('.jsonl'): continue
    sid=f[:-6]
    try: title=json.load(open(f'{src}/{sid}/custom-title.json'))['customTitle']
    except Exception: title=sid
    out=[];first=None
    for line in open(f'{src}/{f}'):
        try: e=json.loads(line)
        except: continue
        if e.get('type') not in('user','assistant') or e.get('isMeta'): continue
        first=first or e.get('timestamp','')
        c=e['message']['content']
        if isinstance(c,str): c=[{'type':'text','text':c}]
        for b in c:
            t=b.get('type')
            if t=='text':
                txt=b['text'].strip()
                if not txt or txt.startswith('<system-reminder>') or txt.startswith('<local-command'): continue
                txt=re.sub(r'<system-reminder>.*?</system-reminder>','',txt,flags=re.S).strip()
                if txt: out.append(f"### {e['type']}\n\n{txt}\n")
            elif t=='tool_use':
                i=b.get('input',{})
                d=i.get('command') or i.get('file_path') or i.get('description') or i.get('pattern') or ''
                out.append(f"> tool `{b['name']}`: {str(d)[:300]}\n")
    name=f"{first[:10]}-{re.sub(r'[^a-z0-9]+','-',title.lower()).strip('-')}.md"
    open(f'{dst}/{name}','w').write(scrub(f"# {title}\n\nSession `{sid}`, started {first}. Text only; tool results omitted.\n\n"+"\n".join(out)))
    print(name)
