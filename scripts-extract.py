import zipfile, json, os, io, base64, hashlib
from PIL import Image
ZIP=os.path.expanduser("~/workspace/browser_downloads/sess-1968216009/browser-download-20261229T192846.697171366Z-0-designer-kit.zip")
ROOT=os.path.expanduser("~/workspace/autohdr-bounty/app")
MEDIA=os.path.join(ROOT,"public/media"); os.makedirs(MEDIA,exist_ok=True)
z=zipfile.ZipFile(ZIP); PREFIX="AutoHDR Design Project/"
names=set(z.namelist())
cache={}
def slug(s): return hashlib.md5(s.encode()).hexdigest()[:10]
def extract(path, maxw=960):
    if not path: return None
    p=path.lstrip("./")
    if p in cache: return cache[p]
    full=PREFIX+p
    if full not in names: 
        print("MISSING",p); return None
    data=z.read(full)
    try:
        if p.endswith(".avif"):
            import subprocess
            r=subprocess.run(["ffmpeg","-v","error","-i","pipe:0","-f","image2pipe","-vcodec","png","pipe:1"],input=data,capture_output=True)
            data=r.stdout
        im=Image.open(io.BytesIO(data)).convert("RGB")
    except Exception as e:
        print("IMGFAIL",p,e); return None
    w,h=im.size
    if w>maxw: im=im.resize((maxw,int(h*maxw/w)),Image.LANCZOS)
    name=slug(p)+".webp"; out=os.path.join(MEDIA,name)
    im.save(out,"WEBP",quality=72,method=4)
    # dominant color + tiny placeholder
    small=im.resize((16,max(1,int(16*im.size[1]/im.size[0]))))
    buf=io.BytesIO(); small.save(buf,"WEBP",quality=40)
    ph="data:image/webp;base64,"+base64.b64encode(buf.getvalue()).decode()
    avg=im.resize((1,1)).getpixel((0,0))
    rec={"src":"media/"+name,"w":im.size[0],"h":im.size[1],"ph":ph,"tone":"#%02x%02x%02x"%avg,"bytes":os.path.getsize(out)}
    cache[p]=rec; return rec

catalog=json.load(open(os.path.expanduser("~/workspace/autohdr-bounty/test-project/AutoHDR Design Project/src/catalog.json")))
kindmap={"models":"Photo Models","photo":"Photo Presets","templates":"Video Templates","video":"Video Presets"}
tools=[]
for t in catalog:
    poster=extract(t.get("poster") or t.get("after"))
    before=extract(t.get("before")) if t.get("before") else None
    after=extract(t.get("after") or t.get("poster"))
    inputs=[]
    for inp in (t.get("inputs") or [])[:8]:
        if isinstance(inp,dict) and inp.get("url"):
            r=extract(inp["url"],640)
            if r: inputs.append({"label":inp.get("label","Shot"),**r})
    ports=t.get("ports") or []
    reqs=t.get("requirements") or [p.get("instruction","") for p in ports]
    tools.append({"id":t["id"],"kind":kindmap.get(t["kind"],t["kind"]),"title":t["title"],
      "summary":(t.get("summary") or "").strip(),"creator":t.get("creator") or "AutoHDR",
      "categories":t.get("categories") or [],"requirements":[r for r in reqs if r],
      "ports":[{"label":p.get("label","Photo"),"instruction":p.get("instruction","")} for p in ports],
      "credits":t.get("credits",1),"rating":t.get("rating") or 4.6,"poster":poster,"before":before,"after":after,"inputs":inputs})

# Vice City + featured from data.js
s=open(os.path.expanduser("~/workspace/autohdr-bounty/test-project/AutoHDR Design Project/data.js")).read()
kit=json.loads(s[s.index("{"):s.rindex("}")+1])
byid={t["id"]:t for t in tools}
# enrich melt blue hour pair from kit examples
for kt in kit["tools"]:
    ex=kt.get("examples") or []
    if kt["id"]=="melt-blue-hour" and ex:
        t=byid["preset-melt-blue-hour"]
        t["before"]=extract(ex[0]["inputs"][0]["src"]); t["after"]=extract(ex[0]["output"]["src"]); t["poster"]=t["after"]
    if kt["id"]=="true" and ex:
        t=byid["model-true"]
        t["before"]=extract(ex[0]["inputs"][0]["src"]); t["after"]=extract(ex[0]["output"]["src"]); t["poster"]=t["after"]
vice=[t for t in kit["tools"] if t["id"]=="vice-city"][0]
vinputs=[]
for i,inp in enumerate(vice["creator"]["inputs"][:10]):
    r=extract(inp["src"],640)
    if r: vinputs.append({"label":inp.get("alt") or f"Room {i+1}",**r})
tools.append({"id":"film-vice-city","kind":"Video Templates","title":"Vice City",
 "summary":"A whole edited shoot becomes a tour with cuts, pace and a point of view. Built for listings with a pulse.",
 "creator":"AutoHDR","categories":["Tour","Cinematic"],"requirements":["A full edited shoot: exterior, entry, living, kitchen, primary, bath, terrace.","Horizontal photos, brightest room first if you can."],
 "ports":[{"label":"Full shoot","instruction":"10–30 edited photos from one listing, in walk-through order."}],
 "credits":40,"rating":4.8,"poster":extract("media/t03.jpg"),"before":vinputs[0] if vinputs else None,
 "after":extract("media/t03.jpg"),"inputs":vinputs})
# five shot inputs already in catalog; ensure poster
# Feed posts: fresh names, pairs from kit examples
people=[("Maren Cole","Austin, TX"),("Devon Park","Denver, CO"),("Priya Nair","Scottsdale, AZ"),("Jonah Fields","Nashville, TN"),
("Sofia Reyes","Miami, FL"),("Caleb Moore","Charlotte, NC"),("Ingrid Halvorsen","Seattle, WA"),("Marcus Webb","Dallas, TX"),
("Lena Ortiz","San Diego, CA"),("Tom Becker","Chicago, IL"),("Ava Lindqvist","Portland, OR"),("Ruth Callahan","Atlanta, GA"),
("Omar Haddad","Phoenix, AZ"),("Grace Liu","San Jose, CA"),("Ben Hartley","Kansas City, MO"),("Nina Petrova","Las Vegas, NV"),
("Sam Whitaker","Boise, ID"),("Elena Brooks","Charleston, SC")]
arenas=["Twilight","Interiors","Exteriors","Kitchens","Blue Hour","Tours"]
toolmap={"true":"model-true","melt":"model-melt","luxe":"model-luxe","kasl-balanced":"model-kasl","pulse":"model-pulse","brut":"model-brut","folio":"model-folio","editorial-moody":"model-editorial","fuse":"model-fuse","iris":"model-iris","melt-blue-hour":"preset-melt-blue-hour","skyfall":"preset-skyfall","pink-silk":"preset-pink-silk","golden-edge":"preset-golden-edge","noir-echo":"preset-noir-echo","flash-fire":"preset-flash-fire","exterior-lights-out-and-interior-reveal":"clip-exterior-lights-out-and-interior-reveal","five-shot-sunlit-architecture-montage":"clip-five-shot-sunlit-architecture-montage","vice-city":"film-vice-city"}
titles=["Glass on the ridge","Last light, kept","Windows pulled clean","The quiet listing","Pool hour","Brick, warmed up","North-facing, fixed","Sunday open house","Cedar and shadow","The corner lot","Twilight, no tripod drama","Kitchen that sells itself","Blue hour, held","Front elevation, honest","Light through the stairwell","The terrace shot","Bathroom, bright not blown","Arrival frame"]
posts=[]; used=set()
picks=[]
for kt in kit["tools"]:
    for ex in (kt.get("examples") or []):
        if ex.get("inputs") and ex.get("output",{}).get("src","").endswith((".jpg",".webp",".png")):
            picks.append((kt,ex)); break
for i,(kt,ex) in enumerate(picks[:18]):
    before=extract(ex["inputs"][0]["src"]); after=extract(ex["output"]["src"])
    if not before or not after: continue
    name,city=people[i%len(people)]
    posts.append({"id":f"post-{i+1:02d}","title":titles[i%len(titles)],"photographer":name,"city":city,
      "arena":f"{city.split(',')[0]} · {arenas[i%len(arenas)]}","category":arenas[i%len(arenas)],
      "toolId":toolmap.get(kt["id"],"model-true"),"toolName":kt["name"],
      "score":round(4.62+((i*37)%35)/100,2),"judges":87+((i*53)%640),"respect":124+((i*91)%1800),
      "recreated":18+((i*47)%420),"hoursAgo":[2,5,9,14,26,31,47,53,70,96,120,150,190,240,310,400,520,700][i],
      "before":before,"after":after,
      "exif":f"f/{[8,7.1,9,6.3][i%4]} · bracket ×{[3,5,3,7][i%4]} · {[16,14,17,15][i%4]}mm · ISO {100+ (i%3)*60}",
      "note":["Shot at 6:42pm, sky did the work.","Agent wanted it brighter. Held the windows instead.","One bracket set, no reshoot.","Twilight was fake. The light wasn't."][i%4]})
# font + hero
open(os.path.join(ROOT,"public/fonts/geist.woff2"),"wb").write(z.read(PREFIX+"brand/geist.woff2"))
# videos: five-shot + vice trimmed/compressed later by ffmpeg if present
for src,dst in [("media/c03.mp4","five-shot.mp4"),("media/t03.mp4","vice-city.mp4")]:
    open(os.path.join(MEDIA,dst),"wb").write(z.read(PREFIX+src))
json.dump({"tools":tools,"posts":posts},open(os.path.join(ROOT,"src/data.json"),"w"))
total=sum(os.path.getsize(os.path.join(MEDIA,f)) for f in os.listdir(MEDIA))
print("tools",len(tools),"posts",len(posts),"media files",len(os.listdir(MEDIA)),"MB",round(total/1e6,2))
print("largest",sorted([(os.path.getsize(os.path.join(MEDIA,f)),f) for f in os.listdir(MEDIA)],reverse=True)[:5])
