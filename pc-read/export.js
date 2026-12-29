import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {initializeAuth,inMemoryPersistence,browserPopupRedirectResolver,signInWithPopup,GoogleAuthProvider,signOut} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {original} from './service.js';
import {bundle,backupBundle} from './bundle.js';
import {receiver} from './pair.js';
const desktop=receiver();
const $=id=>document.getElementById(id);
const status=text=>$('state').textContent=text;
const cfg=window.LOBSTER_FIREBASE;
if(cfg.projectId!=='lobfriends'||cfg.authDomain!=='lobfriends.firebaseapp.com')throw Error('project');
const auth=initializeAuth(initializeApp(cfg,'sami-pc-read'),{persistence:inMemoryPersistence,popupRedirectResolver:browserPopupRedirectResolver});
let epoch=0,url=null;
function removeDownload(){
  if(url)URL.revokeObjectURL(url);
  url=null;
  $('result').replaceChildren();
}
function clear(){
  epoch++;
  removeDownload();
  $('choices').replaceChildren();
}
function show(data){
  removeDownload();
  url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  const a=document.createElement('a');
  a.href=url;
  a.download='sami-'+data.source+'-'+data.row.t+'.json';
  a.textContent='下載這份預覽檔';
  $('result').append(a);
  const code=desktop?.label();
  if(code){
    const msg=document.createElement('p');
    msg.textContent='請確認本機 Godot 顯示的配對碼也是 '+code+'。如果你沒有自行啟動本機預覽，請勿傳送。';
    const send=document.createElement('button');
    send.textContent='傳送至本機 Godot';
    send.onclick=async()=>{
      if(!auth.currentUser||!desktop.send(data)){status('配對已失效，請從本機預覽重新開啟。');return}
      clear();
      await signOut(auth);
      status('資料已送往本機，請回到 Godot 預覽頁確認結果。此頁已登出。');
    };
    $('result').append(msg,send);
  }
  status(data.source==='slot'?'角色 '+(data.row.slot+1)+' 已唯讀取得，存檔格式 v'+data.row.ver+'。下載後請清除並登出。':'已讀取歷史備份，下載後請清除並登出。');
}
$('clear').onclick=async()=>{desktop?.cancel();clear();await signOut(auth);status('已登出。')};
window.addEventListener('pagehide',()=>{clear();signOut(auth)});
$('signin').onclick=async()=>{
  clear();
  const id=epoch;
  $('signin').disabled=true;
  try{
    const provider=new GoogleAuthProvider();
    provider.setCustomParameters({prompt:'select_account'});
    const {user}=await signInWithPopup(auth,provider);
    if(id!==epoch){await signOut(auth);return}
    const live=()=>id===epoch&&auth.currentUser===user;
    const service=original(user,live);
    function item(name,op){
      const b=document.createElement('button');
      b.textContent=name;
      $('choices').append(b);
      b.onclick=async()=>{
        if(!live())return;
        removeDownload();
        for(const el of $('choices').children)el.disabled=true;
        status('正在讀取…');
        try{await op()}catch(e){
          if(live())status(({version:'存檔版本較新，請更新讀取器。',changed:'角色已變更，請重新取得清單。',
            missing:'目前無法讀取這個角色。',expired:'請重新登入。'})[e.issue]||'無法取得這份資料，未改動原檔。');
        }finally{if(live())for(const el of $('choices').children)el.disabled=false}
      };
    }
    const modes=()=>{
      $('choices').replaceChildren();
      item('原版角色清單',async()=>{
        const src=await service.catalog();
        if(!live())return;
        modes();
        status(src.occupied.length?'請選擇角色。':'沒有已建立的角色。');
        for(const k of src.occupied)item('角色 '+(k+1)+(k===src.current?'（目前）':''),async()=>{
          const row=await service.load(k,src.revision);
          if(!live()||row.slot!==k||row.rootTime!==src.revision)throw {issue:'changed'};
          show(bundle(row));
        });
      });
      item('原版長期備份',async()=>{
        const rows=await service.backups();
        if(!live())return;
        modes();
        status(rows.length?'依日期選擇備份。備份可能早於目前進度。':'沒有可用的長期備份。');
        for(const row of rows.slice(0,12))item('備份 '+new Date(row.t).toLocaleString('zh-TW'),()=>show(backupBundle(row)));
      });
    };
    status('正在取得角色清單…');
    const src=await service.catalog();
    if(!live())return;
    modes();
    status(src.occupied.length?'已登入，請選擇角色。':'沒有已建立的角色。');
    for(const k of src.occupied)item('角色 '+(k+1)+(k===src.current?'（目前）':''),async()=>{
      const row=await service.load(k,src.revision);
      if(!live()||row.slot!==k||row.rootTime!==src.revision)throw {issue:'changed'};
      show(bundle(row));
    });
  }catch(e){if(id===epoch){
    await signOut(auth);
    if(id===epoch)status(({forbidden:'此帳號未開放。',version:'目前的存檔版本較新。',missing:'找不到雲端存檔。',unavailable:'讀取服務暫時無法使用。'})[e.issue]||'登入或讀取未完成。');
  }}
  finally{$('signin').disabled=false}
};
