import {slotOK,SHARED,project} from './projection.js';
const kind='sami-pc-read-1';
const integer=x=>Number.isSafeInteger(x)&&x>0;
export function unpack(input){
  if(input?.type!==kind||!['slot','backup'].includes(input.source))throw Error('file');
  const r=input.row;
  if(!r||!slotOK(r.slot)||!slotOK(r.current)||!Array.isArray(r.occupied)||!r.occupied.every(slotOK)||
     !r.occupied.includes(r.slot)||new Set(r.occupied).size!==r.occupied.length||!integer(r.rootTime)||!integer(r.t)||
     !integer(r.ver)||r.ver>5||typeof r.look!=='string'||typeof r.save!=='string'||typeof r.dex!=='string'||
     !r.shared||typeof r.shared!=='object'||Array.isArray(r.shared))throw Error('bad role');
  if(Object.keys(r.shared).some(k=>!SHARED.includes(k)||!Array.isArray(r.shared[k])))throw Error('bad shared fields');
  return {slot:r.slot,current:r.current,occupied:r.occupied,rootTime:r.rootTime,t:r.t,ver:r.ver,look:r.look,save:r.save,dex:r.dex,shared:r.shared};
}
export function bundle(row,source='slot'){
  const clean=unpack({type:kind,source,row});
  return {type:kind,source,row:clean};
}
export function backupBundle(entry){
  return bundle(project({data:entry.data,t:entry.t},0),'backup');
}
