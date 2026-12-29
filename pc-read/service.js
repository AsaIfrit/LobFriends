// Only the signed-in web SDK calls the original service. No token goes to Node or Godot.
const service='https://lobster-net.asaifrit.workers.dev';
export function original(user,current,request=fetch){
  const check=()=>{if(!current())throw {issue:'cancelled'}};
  async function read(path,body){
    check();
    const token=await user.getIdToken();
    check();
    const response=await request(service+path,{method:'POST',credentials:'omit',mode:'cors',redirect:'error',cache:'no-store',
      signal:AbortSignal.timeout(12000),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
    check();
    if(!response.ok)throw {issue:({401:'expired',403:'forbidden',404:'missing',409:'changed',426:'version'})[response.status]||'unavailable'};
    const data=await response.json();
    check();
    return data;
  }
  const catalog=async()=>read('/save/pc-preview',{reader:'pc-read-1'});
  const load=async(slot,revision)=>read('/save/pc-preview',{reader:'pc-read-1',slot,revision});
  async function backups(){
    const result=await read('/save/bklist',{});
    return Array.isArray(result.list)?result.list:[];
  }
  return {catalog,load,backups};
}
