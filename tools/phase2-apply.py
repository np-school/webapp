import re,sys
p='shared/styles-new.css'
t=open(p,encoding='utf-8').read()

# 1) --ink alias (root)
root_old=re.search(r'  --purple:      var\(--c-ink-deep\);.*?\n  --purple-ring: rgba\(13,27,42,\.1\);\n',t,re.S)
assert root_old
root_new='''  /* --ink* = ชื่อจริง / --purple* = alias เดิม (ทยอยแทนทีละไฟล์ แล้วค่อยลบ alias) */
  --ink:          var(--c-ink-deep);   /* Ink Black */
  --ink-dark:     var(--c-ink);        /* Prussian Blue */
  --ink-light:    var(--c-ink-pale);   /* Alabaster Grey */
  --ink-mid:      var(--c-ink-mid);    /* Dusk Blue */
  --ink-accent:   var(--c-ink-tint);   /* Lavender Grey */
  --ink-ring:     rgba(13,27,42,.1);
  --purple:       var(--ink);
  --purple-dark:  var(--ink-dark);
  --purple-light: var(--ink-light);
  --purple-mid:   var(--ink-mid);
  --purple-accent:var(--ink-accent);
  --purple-ring:  var(--ink-ring);

  /* ── Scale (เฟส 2) ── */
  --r-xs:4px; --r-sm:6px; --r-md:8px; --r-lg:12px; --r-xl:16px; --r-2xl:20px; --r-pill:999px;
  --fs-3xs:9px; --fs-2xs:10px; --fs-xs:11px; --fs-sm:12px; --fs-md:13px; --fs-base:14px; --fs-lg:16px; --fs-xl:22px; --fs-2xl:28px;
  --ico-xs:12px; --ico-sm:14px; --ico-md:16px; --ico-lg:20px;
'''
t=t.replace(root_old.group(0),root_new,1)

# 2) theme-staff override
st_old=re.search(r'  --purple:        var\(--accent\);.*?  --purple-ring:   var\(--accent-ring\);\n',t,re.S)
assert st_old
st_new='''  --ink:           var(--accent);
  --ink-dark:      var(--accent-dark);
  --ink-light:     var(--accent-tint);
  --ink-mid:       var(--accent-mid);
  --ink-accent:    var(--accent-light);
  --ink-ring:      var(--accent-ring);
  /* ต้องนิยามซ้ำ: var() ถูก resolve ที่ element ที่ประกาศ ไม่ใช่ที่ที่ใช้ */
  --purple:        var(--ink);
  --purple-dark:   var(--ink-dark);
  --purple-light:  var(--ink-light);
  --purple-mid:    var(--ink-mid);
  --purple-accent: var(--ink-accent);
  --purple-ring:   var(--ink-ring);
'''
t=t.replace(st_old.group(0),st_new,1)
open(p,'w',encoding='utf-8').write(t)

# 3) exact-match replacement in central CSS only (skip :root token block)
R={'4':'xs','6':'sm','8':'md','12':'lg','16':'xl','20':'2xl'}
F={'9':'3xs','10':'2xs','11':'xs','12':'sm','13':'md','14':'base','16':'lg','22':'xl','28':'2xl'}
cnt={'r':0,'f':0}
def run(path):
    s=open(path,encoding='utf-8').read()
    # protect the token block
    m=re.search(r'  /\* ── Scale \(เฟส 2\) ── \*/.*?--ico-lg:20px;\n',s,re.S)
    head,blk,tail=(s[:m.start()],m.group(0),s[m.end():]) if m else ('',  '', s)
    def rr(mo):
        v=mo.group(2)
        if v=='999': cnt['r']+=1; return mo.group(1)+'var(--r-pill)'
        if v in R: cnt['r']+=1; return mo.group(1)+f'var(--r-{R[v]})'
        return mo.group(0)
    def ff(mo):
        v=mo.group(2)
        if v in F: cnt['f']+=1; return mo.group(1)+f'var(--fs-{F[v]})'
        return mo.group(0)
    for part in ('h','t'):
        x=head if part=='h' else tail
        x=re.sub(r'(border-radius:\s*)(\d+)px(?=\s*(?:;|\}|!important))',rr,x)
        x=re.sub(r'(border-radius:\s*)(999)px(?=\s*(?:;|\}|!important))',rr,x)
        x=re.sub(r'(font-size:\s*)(\d+)px(?=\s*(?:;|\}|!important))',ff,x)
        if part=='h': head=x
        else: tail=x
    open(path,'w',encoding='utf-8').write(head+blk+tail)
for f in ['shared/styles-new.css','shared/finance.css']: run(f)
print(cnt)
