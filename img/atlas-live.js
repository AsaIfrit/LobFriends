/* 世界地圖檢視頁專用。座標以東為 +x、南為 +y，與遊戲的 X、Z 一致。
   原圖集的地點是錨點。編輯器的 slot 只決定 3D 場景存放位置，不能作為大陸上的經緯度。 */
const atlasLive=(()=>{
 const palette={grass:'#96bc61',rock:'#938c80',tile:'#a59883',dirt:'#bd945b',sand:'#e5cb90',snow:'#dae6f2'};
 const byId=(a,b)=>a.id.localeCompare(b.id,'en',{numeric:true});
 function layout(seed,rows){
  const all=new Map(rows.map(r=>[r.id,r])),tiles=[],taken=new Set(),placed=new Map();
  const coord=(x,y)=>x+','+y;
  const mark=(t,l)=>{placed.set(l.key,t);t.layers.push(l)};
  function put(x,y,id,name,layers,adapt){
   const t={x,y,id,name,layers:[],cover:0,adapt};
   tiles.push(t);taken.add(coord(x,y));
   for(const l of layers)mark(t,l);
   // 修練場第八區畫在東側相鄰格。
   if(t.id==='c14'&&layers.some(l=>l.key==='c21'))taken.add(coord(x+1,y));
   return t;
  }
  const layer=r=>({key:r.id,name:r.name||r.id});
  for(const a of seed){
   const parts=a.layers.filter(l=>l.key==='field'||all.has(l.key));
   if(!parts.length)continue;
   const layers=parts.map(l=>({key:l.key,name:all.get(l.key)?.name||l.name}));
   const name=a.layers.length===1&&layers[0].name!==parts[0].name?layers[0].name:a.name;
   const t=put(a.x,a.y,a.id,name,layers,!!all.get(layers[0].key)?.updated);
   t.cover=Math.max(0,parts.indexOf(a.layers[a.cover]));
  }
  const ordered=rows.slice().sort(byId);
  const pending=ordered.filter(r=>!placed.has(r.id));
  const edges=new Map();
  function add(id,other,dx,dy,from){
   if(Math.max(Math.abs(dx),Math.abs(dy))<.08)return;
   if(!edges.has(id))edges.set(id,[]);
   const x=Math.abs(dx)>=Math.abs(dy)?Math.sign(dx):0,y=x?0:Math.sign(dy);
   edges.get(id).push({other,x,y,w:(from?1.2:1)*Math.min(1,Math.max(Math.abs(dx),Math.abs(dy)))});
  }
  for(const r of ordered)for(const l of r.links){
   add(l.to,r.id,l.dx,l.dy,true);
   add(r.id,l.to,-l.dx,-l.dy,false);
  }
  function nearest(x,y,hints){
   let best=Infinity,answer;
   for(let ring=0;ring<=taken.size+1;ring++){
    for(let j=-ring;j<=ring;j++)for(let i=-ring;i<=ring;i++){
     if(Math.max(Math.abs(i),Math.abs(j))!==ring||taken.has(coord(x+i,y+j)))continue;
     let cost=i*i+j*j;
     for(const {other,x:dx,y:dy,w} of hints){
      const p=placed.get(other),a=x+i-p.x,b=y+j-p.y,along=a*dx+b*dy;
      cost+=w*(3*(a*dy-b*dx)**2+(along-1)**2+Math.max(0,1-along)*50);
     }
     if(cost<best){best=cost;answer=[x+i,y+j];}
    }
    if(best<=(ring+1)**2)break;
   }
   return answer;
  }
  while(pending.length){
   // 先接已有鄰居、位置較明確的區域，再沿著同批新增的支線往外排。
   let n=0,hints=[],confidence=-1;
   for(let i=0;i<pending.length;i++){
    const h=(edges.get(pending[i].id)||[]).filter(v=>placed.has(v.other));
    const weight=h.reduce((v,p)=>v+p.w,0);
    if(weight>confidence){confidence=weight;hints=h;n=i;}
   }
   // 沒有通向已定位區域的有效傳送點，整組留待連通後再顯示。
   if(!hints.length)break;
   const [r]=pending.splice(n,1);
   const h=hints.sort((a,b)=>b.w-a.w)[0],t=placed.get(h.other);
   put(...nearest(t.x+h.x,t.y+h.y,hints),r.id,r.name||r.id,[layer(r)],true);
  }
  return tiles;
 }

 // 未載入場景或超出發佈容量時，由同版地圖的公尺座標繪圖。
 function render(r){
  const s=r.surface,w=s.w,h=w/2,c=document.createElement('canvas');
  c.width=c.height=420;
  const g=c.getContext('2d'),base=palette[r.ground]||palette.grass,sea='#5cb9ca';
  g.scale(420/w,420/w);g.translate(h-s.cx,h);
  const fill=(color,x=s.cx-h,y=-h,a=w,b=w)=>{g.fillStyle=color;g.fillRect(x,y,a,b)};
  fill(base);
  let seed=123+r.v;
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  for(const [key,idx] of Object.entries(s.pt||{})){
   const [i,j]=key.split(',').map(Number),color=s.colors[idx];
   if(color)fill('#'+color.toString(16).padStart(6,'0'),s.cx+i*2-171,j*2-171,2.1,2.1);
  }
  g.lineCap=g.lineJoin='round';
  function line(pts,color,width,inside){
   if(!pts?.length)return;
   g.beginPath();for(const [x,y] of pts)g.lineTo(x,y);
   if(inside){g.closePath();g.fillStyle=inside;g.fill();}
   g.strokeStyle=color;g.lineWidth=width;g.stroke();
  }
  for(const p of s.paths||[])line(p.p,'#d6b07a',2*(p.w||1.6));
  for(const p of s.rivers||[]){
   line(p.p,'#e5d6a1',2*(p.w||3)+1.6);
   line(p.p,sea,2*(p.w||3));
  }
  const coast=s.coast||{},side=coast.side,beach='#f7dfaa';
  if(side==='i'){
   const pts=coast.land?.length?coast.land:Array.from({length:48},(_,i)=>[s.cx+Math.cos(i*Math.PI/24)*h*.8,Math.sin(i*Math.PI/24)*h*.8]);
   g.beginPath();g.rect(s.cx-h,-h,w,w);g.moveTo(...pts[0]);for(const p of pts)g.lineTo(...p);
   g.closePath();g.fillStyle=sea;g.fill('evenodd');line([...pts,pts[0]],beach,2);
  }else if(/^[nsew]$/.test(side)){
   const horiz=side==='n'||side==='s',sign=side==='n'||side==='w'?-1:1;
   const point=(a,b)=>horiz?[s.cx+a,b*sign]:[s.cx+b*sign,a];
   const d=h-(coast.w||16)*.45;
   const edge=coast.line?.length>1?coast.line.slice().sort((a,b)=>a[horiz?0:1]-b[horiz?0:1]):[point(-h,d),point(h,d)];
   line([...edge,point(h,h+2),point(-h,h+2)],sea,.3,sea);line(edge,beach,2);
  }
  for(const bay of coast.bays||[])line(bay,beach,2,sea);
  for(let i=0;i<4300;i++)fill(rand()>.5?'#fff1':'#553d1710',s.cx+(rand()-.5)*w,(rand()-.5)*w,w/170,w/245);
  const oval=(x,y,a,b,color)=>{g.beginPath();g.ellipse(x,y,a,b,0,0,2*Math.PI);g.fillStyle=color;g.fill()};
  for(const [kind,x,z,scale,rot,col,k] of s.objects.sort((a,b)=>a[2]-b[2])){
   const a=Math.min(6,scale||1);
   g.save();g.translate(x,z);g.scale(a,a);
   oval(.5,.35,1.7,1,'#47351848');
   if(kind==='tree'){
    const snow=col==='W'||r.ground==='snow';
    oval(0,-1,1.65,1.8,snow?'#94adb4':'#37764c');
    oval(-.23,-1.65,1.45,1.48,({P:'#ecacc6',Y:'#d8b643'})[col]||(snow?'#f5fbff':k==='pine'?'#528863':'#77aa50'));
    oval(-.55,-2.25,.67,.48,'#fffdcc5a');
   }else if(kind==='bld'){
    g.rotate(rot||0);fill('#816047',-2.4,-1.6,4.8,4);fill('#f7e3bf',-2.1,-1,4.2,3);
    fill(r.ground==='snow'?'#eef4ff':'#b8593e',-2.55,-2.4,5.1,3.3);fill('#ffe5ba99',-2.55,-2.4,5.1,1);
   }else{
    oval(0,-.3,1.25,1,'#706b62');oval(-.25,-.64,.9,.65,'#beb9aa');
   }
   g.restore();
  }
  return c.toDataURL('image/webp',.84);
 }
 return {layout,render,palette};
})();
/* 大陸外側採鏡射取樣延續原圖紋理。只為銜接處產生新的透明背景圖，移除地圖後可還原。 */
function atlasBackdrop(g,bg,l,t,r,b){
 for(let i=Math.floor(l/1620);i<Math.ceil(r/1620);i++)for(let j=Math.floor(t/1620);j<Math.ceil(b/1620);j++){
  g.save();g.translate((i+(i&1))*1620,(j+(j&1))*1620);g.scale(i&1?-1:1,j&1?-1:1);
  g.drawImage(bg,0,0,1620.6,1620.6);g.restore();
 }
}
const atlasJoins=new WeakMap();
function atlasJoin(g,bg,t,img,x,y,scale){
 const size=192*scale;
 let patch=atlasJoins.get(t);
 if(patch===undefined){
  const c=document.createElement('canvas'),sample=document.createElement('canvas');
  c.width=c.height=320;sample.width=sample.height=16;
  const a=c.getContext('2d',{willReadFrequently:true}),s=sample.getContext('2d',{willReadFrequently:true});
  s.imageSmoothingQuality='high';s.drawImage(img,0,0,16,16);
  const edge=s.getImageData(0,0,16,16).data;
  a.scale(320/size,320/size);a.translate(size/2-x,size/2-y);
  atlasBackdrop(a,bg,x-size/2,y-size/2,x+size/2,y+size/2);
  const data=a.getImageData(0,0,320,320),v=data.data;
  const water=(r,g,b)=>b>r+31&&g>r+28&&g>132&&b>145;
  const smooth=z=>{z=Math.max(0,Math.min(1,z));return z*z*(3-2*z)};
  let changed=0;
  for(let j=0;j<320;j++)for(let i=0;i<320;i++){
   const k=(i+j*320)*4,u=(i-160)*.6,vv=(j-160)*.6;
   const d=Math.max(Math.abs(u),Math.abs(vv),.74*(Math.abs(u)+Math.abs(vv)+7));
   v[k+3]=0;if(d<30||d>94)continue;
   // 將每個方向的邊緣低頻色延伸至過渡帶，保留底圖的岩面、樹林及水紋。
   const n=Math.max(Math.abs(u),Math.abs(vv)),fx=7.5+u/n*6.45,fy=7.5+vv/n*6.45;
   let R=0,G=0,B=0;
   for(let p=-1;p<=1;p++)for(let q=-1;q<=1;q++){
    const m=(Math.round(fx)+p+16*(Math.round(fy)+q))*4;
    R+=edge[m]/9;G+=edge[m+1]/9;B+=edge[m+2]/9;
   }
   const r=v[k],a0=v[k+1],b=v[k+2],delta=Math.hypot(r-R,a0-G,b-B);
   if(delta<28)continue;
   const px=u+x,py=vv+y;
   const noise=4*Math.sin(px*.17+py*.09)+2.4*Math.sin(py*.31-px*.13)+1.3*Math.cos(py*.49+px*.6);
   const relief=(r+a0+b-400)*.064+noise*1.1+Math.sin(i*.9+j*1.4)*2.2;
   const wet=water(r,a0,b),sea=water(R,G,B),dist=d+noise;
   let alpha=smooth((88-dist)/34)*smooth((delta-28)/55);
   if(wet!==sea){
    const shore=dist-66;
    const foam=smooth(1-Math.abs(shore-2.4)/2);
    const sand=smooth(1-Math.abs(shore+1.6)/6);
    const wash=smooth((11-shore)/9);
    const color=(value,beach,light)=>value+(beach-value)*sand+(light-value)*foam;
    R=color(R,236,219);G=color(G,209,249);B=color(B,154,250);
    alpha=wash;
   }
   v[k]=R+relief;v[k+1]=G+relief;v[k+2]=B+relief;v[k+3]=255*alpha*smooth((d-30)/12);
   if(v[k+3]>80)changed++;
  }
  patch=changed>100?c:null;
  if(patch)a.putImageData(data,0,0);
  atlasJoins.set(t,patch);
 }
 if(patch)g.drawImage(patch,x-size/2,y-size/2,size,size);
}
