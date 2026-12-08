import math, os, sys, time, threading, urllib.request, urllib.error, queue
OUT=sys.argv[1]; ZMAX=int(sys.argv[2]); LANG=sys.argv[3]  # zh_cn | en
BB=(31.95,118.65,32.15,118.95)  # lat0,lon0,lat1,lon1 (urban core)
def t(lat,lon,z):
    n=2**z;return int((lon+180)/360*n),int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)
jobs=[]
for z in range(8,ZMAX+1):
    x0,y0=t(BB[2],BB[1],z);x1,y1=t(BB[0],BB[3],z)
    jobs+=[(z,x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]
q=queue.Queue()
for j in jobs:
    p=f"{OUT}/{j[0]}/{j[1]}/{j[2]}.png"
    if not os.path.exists(p): q.put(j)
total=len(jobs); stats={"ok":0,"err":0,"bytes":0,"blocked":0}; lock=threading.Lock(); stop=threading.Event()
def worker(i):
    while not stop.is_set():
        try: z,x,y=q.get_nowait()
        except queue.Empty: return
        u=f"https://wprd0{1+x%4}.is.autonavi.com/appmaptile?x={x}&y={y}&z={z}&lang={LANG}&size=1&scl=1&style=7"
        for a in range(4):
            try:
                r=urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":"Mozilla/5.0"}),timeout=20)
                d=r.read()
                if len(d)<200: raise ValueError("tiny")
                p=f"{OUT}/{z}/{x}/{y}.png"; os.makedirs(os.path.dirname(p),exist_ok=True)
                open(p+".tmp","wb").write(d); os.replace(p+".tmp",p)
                with lock: stats["ok"]+=1; stats["bytes"]+=len(d); stats["blocked"]=0
                break
            except urllib.error.HTTPError as e:
                if e.code in (403,418,429):
                    with lock: stats["blocked"]+=1
                    if stats["blocked"]>=8: stop.set(); return
                    time.sleep(5*(a+1))
                else: time.sleep(1+a)
            except Exception: time.sleep(1+a)
        else:
            with lock: stats["err"]+=1
        time.sleep(0.25)
def rep():
    while not stop.is_set() and q.qsize()>0 or any(th.is_alive() for th in ths):
        time.sleep(30)
        print(f"{time.strftime('%T')} ok={stats['ok']} err={stats['err']} left={q.qsize()}/{total} MB={stats['bytes']/1e6:.0f}",flush=True)
        if not any(th.is_alive() for th in ths): break
ths=[threading.Thread(target=worker,args=(i,)) for i in range(4)]
[th.start() for th in ths]; rep()
print("DONE" if not stop.is_set() else "STOPPED: blocked", stats, flush=True)
