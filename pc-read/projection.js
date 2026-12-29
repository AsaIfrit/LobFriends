// Both the authenticated server route and the desktop preview use this reader.
// A missing parked document is a conflict, never permission to create a role.
export const SAVE='lobster-save-v4',LOOK='lobster-look',DEX='lobster-dex';
export const SHARED=['placed','blocks','pets','pn','gp','farm'];
const dict=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
export const slotOK=v=>Number.isInteger(v)&&v>=0&&v<4;
const validTime=t=>Number.isSafeInteger(t)&&t>0;
const fail=issue=>{throw Object.assign(Error(issue),{issue})};
function parse(text,limit=921600){
  if(typeof text!=='string'||text.length>limit)fail('format');
  try{return JSON.parse(text)}catch{fail('format')}
}
function rowOf(row){
  if(!dict(row)||!dict(row.data)||!validTime(row.t))fail('incomplete');
  const raw=parse(row.data[SAVE]),look=parse(row.data[LOOK]||'{}',16384);
  if(!dict(raw)||!dict(look)||!dict(raw.inv)||raw.fresh||row.fresh)fail('incomplete');
  if(!Number.isInteger(raw.ver)||raw.ver<1||raw.ver>5)fail('version');
  if(!Number.isInteger(raw.lv)||raw.lv<1||raw.lv>1000000)fail('format');
  if(Object.entries(raw.inv).some(([id,v])=>!id||id.length>160||!Number.isSafeInteger(v)||v<0))fail('inventory');
  for(const k of SHARED)if(k in raw&&!Array.isArray(raw[k]))fail('format');
  return {raw,look};
}
export function indexOf(root){
  if(root==null)fail('empty');
  if(!dict(root)||!dict(root.data)||!validTime(root.t))fail('incomplete');
  const current=root.slot===undefined?0:root.slot;
  if(!slotOK(current))fail('slot');
  const slots=root.slots??{};
  if(!dict(slots))fail('slot');
  const occupied=root.fresh||parse(root.data[SAVE])?.fresh?[]:[current];
  for(const [k,v] of Object.entries(slots)){
    if(!/^[0-3]$/.test(k)||Number(k)===current||!dict(v)||!(validTime(v.t)||v.t===0)||typeof v.look!=='string')fail('slot');
    occupied.push(Number(k));
  }
  return {current,occupied:occupied.sort((a,b)=>a-b)};
}
export function project(root,slot,parked){
  const {current,occupied}=indexOf(root);
  if(!slotOK(slot)||!occupied.includes(slot))fail('slot');
  const row=slot===current?root:parked;
  if(!dict(row)||!dict(row.data)||row.trash&&!row.data[SAVE])fail('incomplete');
  if(slot!==current){
    const summary=root.slots[slot];
    if((summary.t!==0&&summary.t!==row.t)||summary.look!==(row.data[LOOK]??'').slice(0,4000))fail('changed');
  }
  const {raw}=rowOf(row);
  // Preserve all numeric lexemes for the PC codec. Shared arrays are selected
  // in Godot, without re-encoding any character or copying the active inventory.
  const shared={};
  if(current!==slot){
    const active=parse(root.data[SAVE]);
    if(!dict(active)||active.ver>5)fail('version');
    for(const k of SHARED)if(k in active){
      if(!Array.isArray(active[k]))fail('format');
      shared[k]=active[k];
    }
  }
  const dex=root.data[DEX]??'{}';
  if(typeof dex!=='string'||dex.length>921600)fail('format');
  const seen=parse(dex);
  if(!dict(seen)&&!Array.isArray(seen))fail('format');
  return {slot,current,occupied,t:row.t,rootTime:root.t,ver:raw.ver,save:row.data[SAVE],look:row.data[LOOK]||'{}',dex,shared};
}
export async function readSelected({user,read,stillCurrent,slot=null}){
  if(!user||typeof user.uid!=='string'||!/^[-_A-Za-z0-9]{8,128}$/.test(user.uid))fail('auth');
  const owner=user.uid,check=()=>{if(user.uid!==owner||!stillCurrent())fail('cancelled')};
  check();
  const root=await read(owner);check();
  const info=indexOf(root),selected=slot===null?info.current:slot;
  if(!slotOK(selected)||!info.occupied.includes(selected))fail('slot');
  let parked;
  if(selected!==info.current){
    parked=await read(owner+'_s'+selected);check();
    const again=await read(owner);check();
    if(!again||again.t!==root.t||again.slot!==root.slot||again.data?.[SAVE]!==root.data[SAVE]||
      again.data?.[LOOK]!==root.data[LOOK]||again.data?.[DEX]!==root.data[DEX]||
      JSON.stringify(again.slots)!==JSON.stringify(root.slots))fail('changed');
  }
  return project(root,selected,parked);
}
