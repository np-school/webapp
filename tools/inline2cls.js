// เฟส 3: inline style -> คลาส (conservative) ใช้: node inline2cls.js <projectRoot> <outDir>
const fs=require('fs'),path=require('path');
const {parseDocument}=require('htmlparser2');const CSS=require('css-select');const postcss=require('postcss');
const root=process.argv[2],out=process.argv[3];fs.mkdirSync(out,{recursive:true});
const T=(o)=>Object.entries(o);
const M={ // declarations (sorted,normalised) -> [class, css]
 'height:12px;width:12px':['ico-xs','width:var(--ico-xs);height:var(--ico-xs)'],
 'height:14px;width:14px':['ico-sm','width:var(--ico-sm);height:var(--ico-sm)'],
 'height:16px;width:16px':['ico-md','width:var(--ico-md);height:var(--ico-md)'],
 'height:20px;width:20px':['ico-lg','width:var(--ico-lg);height:var(--ico-lg)'],
 'flex:1':['flex-1','flex:1'],
 'flex:1;min-width:0':['flex-fill','flex:1;min-width:0'],
 'color:var(--text);font-size:12px;font-weight:700':['t-label','font-size:var(--fs-sm);font-weight:700;color:var(--text)'],
 'color:var(--text2);font-size:10px':['t-hint','font-size:var(--fs-2xs);color:var(--text2)'],
 'color:var(--text);font-size:16px;font-weight:800':['t-title','font-size:var(--fs-lg);font-weight:800;color:var(--text)'],
 'color:var(--text2);font-size:14px;font-weight:700':['t-sub','font-size:var(--fs-base);font-weight:700;color:var(--text2)'],
 'color:var(--text2);font-size:14px':['t-note','font-size:var(--fs-base);color:var(--text2)'],
 'color:var(--text2);font-size:11px;font-weight:600':['t-meta','font-size:var(--fs-xs);font-weight:600;color:var(--text2)'],
 'color:var(--text2);font-size:12px':['t-caption','font-size:var(--fs-sm);color:var(--text2)'],
 'color:var(--text-heading);font-size:12px;font-weight:800':['t-heading-sm','font-size:var(--fs-sm);font-weight:800;color:var(--text-heading)'],
 'color:var(--text-heading);display:block;font-size:12px;font-weight:700;margin-bottom:5px':['t-field-label','display:block;font-size:var(--fs-sm);font-weight:700;color:var(--text-heading);margin-bottom:5px'],
 'color:var(--text);display:block;font-size:13px;font-weight:700;margin-bottom:6px':['t-field-label-md','display:block;font-size:var(--fs-md);font-weight:700;color:var(--text);margin-bottom:6px'],
 'color:var(--text);font-size:22px;font-weight:800;margin-bottom:8px':['t-h1','font-size:var(--fs-xl);font-weight:800;color:var(--text);margin-bottom:8px'],
 'color:var(--red-bright)':['c-danger','color:var(--red-bright)'],
 'text-align:center':['ta-center','text-align:center'],
 'margin-bottom:var(--gap-section)':['mb-section','margin-bottom:var(--gap-section)'],
 'display:flex;gap:var(--gap-item)':['row-gap-item','display:flex;gap:var(--gap-item)'],
 'display:flex;gap:10px;justify-content:flex-end':['row-end','display:flex;gap:10px;justify-content:flex-end'],
};
const norm=s=>s.split(';').map(x=>x.trim().toLowerCase().replace(/\s*:\s*/,':')).filter(Boolean).sort().join(';');
// JS text for id-touch check
let js='';for(const f of fs.readdirSync(path.join(root,'js')))if(f.endsWith('.js'))js+=fs.readFileSync(path.join(root,'js',f),'utf8')+'\n';
const idTouched=id=>{const re=new RegExp(id.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'g');let m;while((m=re.exec(js))){const w=js.slice(m.index,m.index+160);if(/\.style\b|cssText|setAttribute\(\s*['"]style/.test(w))return true}return false};
const cssCache={};
const rulesOf=file=>cssCache[file]??=(()=>{const css=fs.readFileSync(path.join(root,file),'utf8');const r=[];postcss.parse(css).walkRules(rule=>{if(rule.parent&&rule.parent.type==='atrule'&&/keyframes/.test(rule.parent.name))return;const props=new Set(),imp=new Set();rule.walkDecls(d=>{props.add(d.prop.toLowerCase());if(d.important)imp.add(d.prop.toLowerCase())});r.push({sel:rule.selector,props,imp})});return r})();
const allProps=ds=>new Set(ds.split(';').map(x=>x.split(':')[0]));
const expand={width:['width'],height:['height'],flex:['flex','flex-grow','flex-shrink','flex-basis'],'min-width':['min-width'],'font-size':['font-size','font'],'font-weight':['font-weight','font'],color:['color'],display:['display'],'margin-bottom':['margin-bottom','margin'],gap:['gap'],'justify-content':['justify-content'],'text-align':['text-align']};
const spec=sel=>{sel=sel.replace(/::?[a-z-]+\([^)]*\)/g,m=>/^:(not|is|where|has)/.test(m)?'.x':'').replace(/::[a-z-]+/g,'');const ids=(sel.match(/#[\w-]+/g)||[]).length;const cl=(sel.match(/\.[\w-]+|\[[^\]]*\]|:[a-z-]+/g)||[]).length;return ids*100+cl};
function conflicts(dom,el,rules,props){
  const need=new Set();props.forEach(p=>(expand[p]||[p]).forEach(x=>need.add(x)));
  for(const r of rules){ if(![...r.props].some(p=>need.has(p)))continue;
    for(let s of r.sel.split(',')){ s=s.trim(); if(/::/.test(s)||/:(before|after)\b/.test(s))continue;
      s=s.replace(/:(hover|focus|active|focus-within|focus-visible|visited|disabled|checked|enabled|placeholder-shown|-webkit-[a-z-]+|-moz-[a-z-]+)/g,'');
      try{ if(CSS.is(el,s,{xmlMode:false})){const hasImp=[...need].some(x=>r.imp&&r.imp.has(x));if(spec(s)>=1||hasImp)return s;}}catch(e){return 'UNPARSEABLE:'+s} } }
  return null;}
const stat={};const skipLog=[];const used=new Set();
const pages=fs.readdirSync(root).filter(f=>f.endsWith('.html'));
for(const page of pages){
  let html=fs.readFileSync(path.join(root,page),'utf8');
  const dom=parseDocument(html,{withStartIndices:true,withEndIndices:true,lowerCaseAttributeNames:false});
  const links=[...html.matchAll(/<link[^>]+href="(shared\/[^"]+\.css)"/g)].map(m=>m[1]);
  let rules=links.flatMap(rulesOf);
  const styleEls=CSS.selectAll('style',dom);
  for(const s of styleEls){const t=s.children.map(c=>c.data||'').join('');try{postcss.parse(t).walkRules(rule=>{const props=new Set(),imp=new Set();rule.walkDecls(d=>{props.add(d.prop.toLowerCase());if(d.important)imp.add(d.prop.toLowerCase())});rules.push({sel:rule.selector,props,imp})})}catch(e){}}
  // include classes we will add? not needed. collect edits
  const edits=[];stat[page]={converted:0,conflict:0,jsid:0,nomatch:0};
  for(const el of CSS.selectAll('[style]',dom)){
    const st=el.attribs.style;const key=norm(st);const m=M[key];if(!m){stat[page].nomatch++;continue}
    if(el.attribs.id&&idTouched(el.attribs.id)){stat[page].jsid++;skipLog.push([page,el.name,el.attribs.id,'JS แตะ style ของ id นี้']);continue}
    const c=conflicts(dom,el,rules,[...allProps(key)]);
    if(c){stat[page].conflict++;skipLog.push([page,el.name+(el.attribs.class?'.'+el.attribs.class.split(/\s+/)[0]:''),'ชน CSS: '+c.slice(0,60),key.slice(0,50)]);continue}
    // locate start tag
    const s=el.startIndex;let i=s,q=null;for(;i<html.length;i++){const ch=html[i];if(q){if(ch===q)q=null}else if(ch==='"'||ch==="'")q=ch;else if(ch==='>')break}
    let tag=html.slice(s,i+1);
    const sm=tag.match(/\sstyle="[^"]*"/);if(!sm){continue}
    let nt=tag.replace(sm[0],'');
    const cm=nt.match(/\sclass="([^"]*)"/);
    if(cm)nt=nt.replace(cm[0],` class="${(cm[1]+' '+m[0]).trim()}"`);
    else nt=nt.replace(/^<([a-zA-Z0-9-]+)/,`<$1 class="${m[0]}"`);
    edits.push([s,i+1,nt]);used.add(m[0]);stat[page].converted++;
  }
  edits.sort((a,b)=>b[0]-a[0]);for(const [a,b,t] of edits)html=html.slice(0,a)+t+html.slice(b);
  fs.writeFileSync(path.join(out,page),html);
}
// css block
const seen=new Set(),lines=[];for(const [k,[n,c]] of Object.entries(M)){if(!used.has(n)||seen.has(n))continue;seen.add(n);lines.push(`.${n} { ${c}; }`)}
fs.writeFileSync(path.join(out,'_classes.css'),lines.join('\n')+'\n');
fs.writeFileSync(path.join(out,'_skips.json'),JSON.stringify(skipLog,null,1));
console.table(stat);
