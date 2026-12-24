/* Sami Story | Language selection. Keep saved items, player names and chat out of the translation layer. */
const SAMI_LANGS=Object.freeze([['zh-TW','繁體中文'],['zh-CN','简体中文'],['en','English'],['ja','日本語'],['ko','한국어'],['th','ไทย'],['es','Español']]);
const SAMI_PREF_KEY='lobster-lang';
const samiValidChoice=v=>v==='auto'||SAMI_LANGS.some(([id])=>id===v);
// Match the entire preference list in order. Script takes precedence over region.
function samiMatchLanguage(preferences){
  let hasLocale=false;
  for(const raw of preferences){
    if(typeof raw!=='string')continue;
    const tag=raw.trim().replaceAll('_','-');
    let language,script,region;
    if(typeof Intl!=='undefined'&&Intl.Locale){
      try{({language,script,region}=new Intl.Locale(tag))}catch(_){continue}
    }else{
      const match=/^([a-z]{2,3})(?:-([a-z]{4}))?(?:-([a-z]{2}|\d{3}))?(?:-[a-z\d-]+)?$/i.exec(tag);
      if(!match)continue;
      language=match[1].toLowerCase();script=match[2];region=match[3];
    }
    if(!language||language==='und'||language==='zxx')continue;
    hasLocale=true;
    if(['zh','cmn','yue'].includes(language)){
      const writing=(script||'').toLowerCase();
      if(writing==='hant')return 'zh-TW';
      if(writing==='hans')return 'zh-CN';
      if(['TW','HK','MO'].includes((region||'').toUpperCase()))return 'zh-TW';
      if(['CN','SG','MY'].includes((region||'').toUpperCase()))return 'zh-CN';
      return language==='yue'?'zh-TW':'zh-CN';
    }
    if(SAMI_LANGS.some(([id])=>language===id))return language;
  }
  return hasLocale?'en':'zh-TW';
}
function samiBrowserLanguage(){
  const list=[];
  try{if(Array.isArray(navigator.languages))list.push(...navigator.languages)}catch(_){}
  try{list.push(navigator.language)}catch(_){}
  return samiMatchLanguage(list);
}
function samiPreference(){
  const param=new URL(location.href).searchParams.get('lang');
  if(samiValidChoice(param))return param; // A preview link never changes a player's preference.
  try{const v=localStorage.getItem(SAMI_PREF_KEY);if(samiValidChoice(v))return v}catch(_){}
  return 'auto';
}
let samiChoice=samiPreference();
const SAMI_REQUESTED=samiChoice==='auto'?samiBrowserLanguage():samiChoice;
let SAMI_LANG=SAMI_REQUESTED;
document.documentElement.lang=SAMI_LANG;
if(SAMI_LANG!=='zh-TW'){
  // stamp.js publishes content hashes before this loader. Only load the selected pack.
  const file='js/lang-'+SAMI_LANG+'.js';
  const v=window.JSV?.[file];
  document.write('<script src="'+file+(v?'?v='+encodeURIComponent(v):'')+'"><\/script>');
}
function samiCheckPack(){
  if(SAMI_LANG!=='zh-TW'&&!window.SAMI_MESSAGES){
    SAMI_LANG='zh-TW';
    samiLocaleUI=null;
    document.documentElement.lang=SAMI_LANG;
  }
}
function samiText(s) {
  if(SAMI_LANG==='zh-TW'||typeof s!=='string')return s;
  const dict=window.SAMI_MESSAGES;
  return dict&&Object.hasOwn(dict,s)?dict[s]:s;
}
function samiFmt(s,vars) {
  return samiText(s).replace(/⟪(\d+)⟫/g,(_,k)=>vars[k]);
}
// The source reuses brief action labels in different contexts. Translate complete phrases.
let samiLocaleUI={
 ja:['レベルアップ！','新着','オン','オフ','{n}の家','{n}の種'],
 ko:['레벨 업!','신규','켜기','끄기','{n}의 집','{n} 씨앗'],
 th:['เลเวลอัป!','ใหม่','เปิด','ปิด','บ้านของ{n}','เมล็ด{n}'],
 es:['¡Subes de nivel!','Nuevo','Sí','No','Casa de {n}','Semillas de {n}']
}[SAMI_LANG];
function samiNamedLabel(pos,name,fallback){
  return samiLocaleUI?samiLocaleUI[pos].replace('{n}',()=>name):fallback;
}
function samiGiantName(name){
  if(SAMI_LANG==='es')return name+' gigante';
  if(SAMI_LANG==='th')return name+'ยักษ์';
  return samiText('巨大').trim() + (['en','ko'].includes(SAMI_LANG)?' ':'') + name;
}
function samiFurnitureName(name,color,description){
  if(['en','ko','th','es'].includes(SAMI_LANG)){
    return name+' ('+color+')'+(description?' · '+description:'');
  }
  if(description)return color+(SAMI_LANG==='ja'?'の':samiText('的'))+name+'・'+description;
  return name+'（'+color.replace(samiText('色'),'')+'）';
}
// Block recipes share stable material and colour IDs. Names are display-only.
function samiBlockColor(id){
  const key=id.split('_').at(-1);
  const color={red:'紅',orange:'橙',yellow:'黃',green:'綠',mint:'薄荷',blue:'藍',purple:'紫',pink:'粉紅',black:'黑',white:'白',brown:'咖啡'}[key];
  if(!color)return '';
  if(SAMI_LANG==='ko')return ({red:'빨간색',orange:'주황색',yellow:'노란색',green:'초록색',blue:'파란색',purple:'보라색',black:'검은색',white:'흰색',brown:'갈색',pink:'분홍색',mint:'민트색'})[key];
  return SAMI_LANG==='es'?samiText(color).toLowerCase():samiText(color);
}
function samiBlockLabel(id,fallback){
  const [shape,material]=id.split('_');
  if(SAMI_LANG==='en' && shape!=='blk'){
    const mat=({st:'Stone',stone:'Stone',br:'Brick',cr:'Crystal',crys:'Crystal',rf:'Roof Tile'})[material]||'Wood';
    const noun=({stair:'Stairs',slab:'Floor',wall:'Wall',post:'Post'})[shape];
    return [samiBlockColor(id),mat,noun].filter(Boolean).join(' ');
  }
  if(!samiLocaleUI)return fallback;
  const shade=samiBlockColor(id);
  let name;
  if(shape==='blk'){
    name=samiText(({st:'石塊',cr:'水晶方塊',br:'磚塊',rf:'屋瓦方塊',aw:'色遮雨棚'})[material]||'木塊');
  }else{
    const noun=samiText(({stair:'階梯',slab:'地板',wall:'牆壁',post:'柱'})[shape]);
    const mat=samiText(({st:'石',stone:'石',br:'磚',cr:'水晶',crys:'水晶'})[material]||'木頭');
    if(SAMI_LANG==='ja')name=mat+'の'+noun;
    if(SAMI_LANG==='ko')name=mat+' '+noun;
    if(SAMI_LANG==='th')name=noun+mat;
    if(SAMI_LANG==='es')name=noun+' de '+mat.toLowerCase();
  }
  if(!shade)return name||fallback;
  if(SAMI_LANG==='es')return name+' ('+shade+')';
  if(SAMI_LANG==='th')return name+'สี'+shade;
  return shade+(SAMI_LANG==='ja'?'の':' ')+name;
}
/* Localize the original static document once before game scripts create or fill in player data. */
function samiStatic() {
  if(samiLocaleUI){
    for(const e of document.querySelectorAll('#lvUp .t1,#lvPop .a'))e.textContent=samiLocaleUI[0];
    for(const e of document.querySelectorAll('#voxChips [data-vx]'))e.textContent=samiLocaleUI[e.dataset.vx==='on'?2:3];
  }
  const convert=s=>s.replace(/[^\r\n]+/g,row=>{
    const k=row.trim();
    return k?row.replace(k,()=>samiText(k)):row;
  });
  if(SAMI_LANG!=='zh-TW'){
    const tree=document.createTreeWalker(document,NodeFilter.SHOW_TEXT);
    let n;
    while(n=tree.nextNode()){
      if(!n.parentElement||/^(SCRIPT|STYLE|TEXTAREA|NOSCRIPT)$/.test(n.parentElement.tagName)||!/[一-鿿]/.test(n.data))continue;
      n.data=convert(n.data);
    }
    for(const el of document.querySelectorAll('[title],[placeholder],[alt],[aria-label],[data-tip],[data-title]')){
      for(const k of ['title','placeholder','alt','aria-label','data-tip','data-title'])if(el.hasAttribute(k))el.setAttribute(k,convert(el.getAttribute(k)));
    }
  }
  if(SAMI_LANG!==SAMI_REQUESTED){
    const warn=document.createElement('div');warn.setAttribute('role','alert');
    warn.textContent='Language pack unavailable. Showing Traditional Chinese. 語言包讀取失敗，暫用繁中。';
    warn.style.cssText='position:fixed;z-index:99999;bottom:1em;left:5vw;max-width:90vw;padding:.6em;background:#fff8e1;color:#402f25';
    document.body.append(warn);
  }
}
