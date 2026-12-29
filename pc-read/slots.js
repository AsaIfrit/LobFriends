// Match LobFriends slots.js. A parked cloud character has a non-empty look.
// Request only these summary fields and the revision. No raw save or session.
export async function filterSlots(catalog,user,stillCurrent,request=fetch){
  const check=()=>{if(!stillCurrent())throw {issue:'cancelled'}};
  check();
  const parked=catalog.occupied.filter(k=>k!==catalog.current);
  if(!parked.length)return catalog;
  if(parked.some(k=>!Number.isInteger(k)||k<0||k>3)||!/^[-_A-Za-z0-9]{8,128}$/.test(user.uid))throw {issue:'format'};
  const url=new URL('https://firestore.googleapis.com/v1/projects/lobfriends/databases/(default)/documents/saves/'+user.uid);
  url.searchParams.append('mask.fieldPaths','t');
  for(const slot of parked)url.searchParams.append('mask.fieldPaths','slots.`'+slot+'`.look');
  const token=await user.getIdToken();
  check();
  const response=await request(url,{headers:{Authorization:'Bearer '+token},mode:'cors',cache:'no-store',credentials:'omit',
    redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)});
  check();
  if(!response.ok)throw {issue:'summary'};
  const {fields}=await response.json();
  check();
  if(Number(fields?.t?.integerValue??fields?.t?.doubleValue)!==catalog.revision)throw {issue:'changed'};
  const map=fields?.slots?.mapValue?.fields;
  const occupied=catalog.occupied.filter(k=>{
    if(k===catalog.current)return true;
    const look=map?.[String(k)]?.mapValue?.fields?.look?.stringValue;
    if(typeof look!=='string')throw {issue:'changed'};
    return look.length>0;
  });
  return {...catalog,occupied};
}
