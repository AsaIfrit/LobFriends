// Only a local opener can offer a session. No automatic data transfer.
export function receiver(host=window,clock=Date.now){
  if(!host.opener||host.location.hash!=='#desktop'||host.top!==host.self)return null;
  let link=null;
  function pair(e){
    const item=e.data;
    if(link||e.source!==host.opener||!/^http:\/\/(127\.0\.0\.1|localhost):[1-9][0-9]{3,4}$/.test(e.origin)||
      !item||item.type!=='pc-read-hello'||typeof item.id!=='string'||!/^[a-f0-9]{48}$/.test(item.id))return;
    const port=Number(new URL(e.origin).port);
    if(port<1024||port>65535)return;
    link={id:item.id,origin:e.origin,target:e.source,until:clock()+300000};
    link.target.postMessage({type:'pc-read-ack',id:link.id},link.origin);
  }
  host.addEventListener('message',pair);
  const active=()=>link&&link.target===host.opener&&!link.target.closed&&clock()<link.until;
  function cancel(){
    link=null;
    host.removeEventListener('message',pair);
  }
  host.addEventListener('pagehide',cancel,{once:true});
  return {
    cancel,
    label:()=>active()?link.id.slice(0,6).toUpperCase():'',
    send(data){
      if(!active()||data?.type!=='sami-pc-read-1')return false;
      const {target,origin,id}=link;
      cancel();
      target.postMessage({type:'pc-read-result',id,data},origin);
      return true;
    }
  };
}
