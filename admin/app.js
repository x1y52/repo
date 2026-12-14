'use strict';
(()=>{
if(self!==top){document.body.replaceChildren();return}
const $=id=>document.getElementById(id), txt=(id,v)=>$(id).textContent=v;
function el(tag,t=''){let n=document.createElement(tag);n.textContent=t;return n}
const mb=1048576, size=n=>n>=mb?(n/mb).toFixed(2)+' MB':(n/1024).toFixed(1)+' KB';
let catalog, current, original, file, dirty=false, imagesChanged=false, busy=false, removing=false, token='',pending='', urls=[];
const fields=['name','summary','body','changes'];
const valid=id=>/^[a-z0-9][a-z0-9.+_-]{0,149}$/i.test(id);
function list(){
 const q=$('filter').value.trim().toLowerCase(), box=$('items');box.replaceChildren();
 for(const item of catalog.items){
  if(![item.name,item.id,item.version].join(' ').toLowerCase().includes(q))continue;
  const row=el('button'),label=el('span',item.name);row.className='item';label.append(el('small',item.version+' · '+size(item.size)));
  row.append(el('span',Array.from(item.name)[0].toUpperCase()),label,el('span','›'));row.onclick=()=>open(item);box.append(row);
 }
 if(!box.children.length)box.append(el('p',q?'没有找到匹配的插件':'暂无插件，选择安装包开始发布。'));
}
async function load(){
 $('refresh').disabled=$('pick').disabled=true;$('items').replaceChildren();txt('status','正在读取软件源…');
 try{
  const r=await fetch('catalog.json?v='+Date.now(),{cache:'no-store'});if(!r.ok)throw Error();catalog=await r.json();
  if(!/^[0-9a-f]{40}$/.test(catalog.head))throw Error();
  txt('count',catalog.items.length);$('filter').hidden=catalog.items.length<3;$('filter').value='';list();
  if(pending===catalog.head)pending='';
  txt('status',pending?'提交已发送，待部署成功后再刷新。':'先在本机预览，确认发布时才上传。');$('pick').disabled=!!pending;
 }catch{txt('status','读取失败，请检查网络后刷新。')}
 finally{$('refresh').disabled=false}
}
$('filter').oninput=list;$('refresh').onclick=load;load();
$('pick').onclick=()=>$('deb').click();
$('deb').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 $('pick').disabled=$('refresh').disabled=true;$('items').inert=true;
 try{
  if(!/\.deb$/i.test(f.name)||f.size>32*mb)throw Error('请选择不超过 32 MB 的 .deb 文件。');
  txt('status','正在本机读取安装包…');const m=await window.readDeb(f);
  if(!valid(m.id)||!m.version||!m.arch)throw Error('包标识、架构或版本无效。');
  const known=catalog.items.filter(x=>x.id===m.id),same=known.find(x=>x.version===m.version&&x.arch===m.arch);
  txt('status','先在本机预览，确认发布时才上传。');
  if(same){alert('此版本和架构已存在，已打开线上资料，不会覆盖安装包。');open(same);return}
  open({...m,body:m.summary||'',shots:[],banner:null,changes:'',...known[0],version:m.version,arch:m.arch,size:f.size,path:null},f);
 }catch(err){txt('status',err.message||'读取安装包失败。')}
 finally{$('pick').disabled=$('refresh').disabled=false;$('items').inert=false}
};
function open(item,f=null){
 original=item;current={...item,shots:[...item.shots]};file=f;dirty=!!f;imagesChanged=false;
 $('home').hidden=true;$('edit').hidden=false;txt('heading',f?'发布插件':'编辑插件');
 $('meta').replaceChildren(el('b',item.name),el('p',item.version+' · '+size(item.size)),el('p',item.id),el('p',f?f.name:'已发布 · 可直接修改资料'));
 for(const id of fields)$(id).value=item[id]||'';
 $('remove').hidden=!!f;renderMedia();scrollTo(0,0);
}
$('edit').oninput=()=>dirty=true;
function home(){dirty=false;for(const u of urls)URL.revokeObjectURL(u);urls=[];file=current=original=null;$('home').hidden=false;$('edit').hidden=true;scrollTo(0,0)}
$('back').onclick=()=>{if(!dirty||confirm('放弃未发布的改动？'))home()};
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=''}};
function picture(obj){const img=el('img');img.src=obj.url;img.alt='图片预览';return img}
function renderMedia(){
 for(const k of ['banner','shots']){
  $(k).replaceChildren();const a=k==='banner'?[current.banner]:current.shots;
  a.forEach((o,i)=>{if(!o)return;const fig=el('figure'),b=el('button','移除');
   b.onclick=()=>{if(k==='banner')current.banner=null;else current.shots.splice(i,1);imagesChanged=dirty=true;renderMedia()};
   fig.append(picture(o),b);$(k).append(fig)});
 }
}
async function image(f){
 if(f.size>16*mb||!/^image\/(jpeg|png|webp|heic|heif)$/i.test(f.type))throw Error('请选择 16 MB 以内的照片。');
 const src=URL.createObjectURL(f),img=picture({url:src});
 try{await img.decode()}catch{throw Error('图片无法读取，请改用 PNG 或 JPG。')}finally{URL.revokeObjectURL(src)}
 const c=el('canvas'),s=Math.min(1,2160/Math.max(img.naturalWidth,img.naturalHeight));c.width=Math.max(1,Math.round(img.naturalWidth*s));c.height=Math.max(1,Math.round(img.naturalHeight*s));
 const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
 const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.92));if(!blob)throw Error('无法处理图片。');const url=URL.createObjectURL(blob);urls.push(url);return {url,blob};
}
for(const [btn,k] of [['selectBanner','bannerFile'],['selectShots','shotFiles']]){
 $(btn).onclick=()=>$(k).click();$(k).onchange=async e=>{
  const inputs=[...e.target.files];e.target.value='';if(!inputs.length)return;
  $('edit').inert=true;const label=$(btn).textContent;txt(btn,'处理中…');
  try{if(k==='bannerFile')current.banner=await image(inputs[0]);else{
   if(inputs.length+current.shots.length>10)throw Error('最多添加 10 张截图。');
   const newShots=[];for(const f of inputs)newShots.push(await image(f));current.shots.push(...newShots)
  }imagesChanged=dirty=true;renderMedia()}catch(err){alert(err.message)}finally{$('edit').inert=false;txt(btn,label)}
 };
}
function markdown(s){
 const node=el('div');for(const line of s.split('\n').map(x=>x.trim()).filter(Boolean)){
  const p=el(/^#{1,6} /.test(line)?'h3':'p');line.replace(/^#{1,6} /,'').replace(/^[-*] /,'• ').split(/\*\*([^*]+)\*\*/).forEach((x,i)=>p.append(i%2?el('strong',x):x));node.append(p)
 }return node;
}
function review(remove=false){
 removing=remove;const box=$('sample');box.replaceChildren();txt('progress','');$('runs').hidden=true;
 if(!remove){
  for(const id of fields)current[id]=$(id).value.trim();
  if(!current.name||!current.summary){alert('请填写显示名称和一句话简介。');return}
  current.body ||= current.summary;
  if(current.banner)box.append(picture(current.banner));
  box.append(el('h2',current.name),el('p',current.summary));
  const strip=el('div');strip.className='strip';for(const shot of current.shots)strip.append(picture(shot));
  box.append(strip,el('h3','插件介绍'),markdown(current.body));
  if(current.changes)box.append(el('h3','更新日志'),markdown(current.changes));
  box.append(el('h3','插件信息'),el('p',`版本　${current.version}`),el('p',`大小　${size(current.size)}`));
 }else box.append(el('h3',original.name),el('p',original.version+' · '+original.arch),el('p',original.path));
 txt('title',remove?'确认下架':'详情预览');txt('warning',remove?'将从 main 删除这个版本的安装包。详情和图片保留，历史提交和已下载的副本不会消失。':'这次提交将公开到 x1y52/repo。同一包标识下所有版本共用这些资料。请确认有权公开分发，且没有私密内容。');
 $('send').className=remove?'danger':'primary';$('send').hidden=false;sendTitle();$('sheet').showModal();$('sheet').scrollTop=0;
}
function sendTitle(){txt('send',!token?'连接 GitHub 以继续':removing?'确认下架这个版本':'确认公开发布')}
$('preview').onclick=$('review').onclick=()=>review();$('remove').onclick=()=>review(true);
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{if(!busy)b.closest('dialog').close()});
for(const id of ['sheet','auth'])$(id).oncancel=e=>{if(busy)e.preventDefault()};
$('auth').onclose=()=>{$('key').value='';txt('authMsg','')};
$('connect').onclick=()=>{if(token){token='';txt('connect','连接 GitHub')}else $('auth').showModal()};
async function api(path='',data,method=data?'POST':'GET',access=token){
 const response=await fetch('https://api.github.com/repos/x1y52/repo'+path,{method,redirect:'error',cache:'no-store',credentials:'omit',headers:{Authorization:'Bearer '+access,Accept:'application/vnd.github+json',...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined});
 if(!response.ok){const code=response.status;throw Error(({401:'令牌无效或已过期。',403:'GitHub 拒绝了操作，请检查 repo 的 Contents 写入权限和 API 限额。',404:'找不到仓库或无访问权限。',409:'版本冲突，请刷新列表后重试。',422:'GitHub 未接受提交，可能已有其他更新，请核对部署记录。'})[code]||'GitHub 请求失败：'+code)}
 return response.json();
}
$('login').onclick=async()=>{
 const v=$('key').value.trim();if(!/^github_pat_[A-Za-z0-9_]+$/.test(v)){txt('authMsg','请使用 GitHub 细粒度个人访问令牌。');return}
 busy=$('login').disabled=true;txt('authMsg','正在核对仓库权限…');
 try{const repo=await api('',null,'GET',v);if(!repo.permissions?.push)throw Error('此账号没有仓库写入权限。');token=v;txt('connect','断开连接');$('auth').close();sendTitle()}
 catch(err){txt('authMsg',err.message)}finally{busy=$('login').disabled=false}
};
async function upload(blob){
 const content=await new Promise((resolve,reject)=>{
  const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=()=>reject(Error('读取文件失败。'));r.readAsDataURL(blob)
 });
 return (await api('/git/blobs',{content,encoding:'base64'})).sha;
}
async function publish(){
 const id=current.id;if(!valid(id))throw Error('包标识格式不受支持。');
 txt('progress','核对 main 分支…');
 const head=await api('/git/ref/heads/main');
 if(pending||head.object.sha!==catalog.head)throw Error('仓库有新提交。请先检查部署记录，待成功后返回列表刷新再编辑，避免覆盖已有改动。');
 const parent=catalog.head, commit=await api('/git/commits/'+parent), base_tree=commit.tree.sha;
 const base=await api('/git/trees/'+base_tree+'?recursive=1');
 if(base.truncated)throw Error('仓库文件过多，已停止提交。');
 const existing=new Map(base.tree.filter(v=>v.type==='blob').map(v=>[v.path,v.sha]));
 const edits=new Map();function put(path,change){edits.set(path,{path,mode:'100644',type:'blob',...change})}
 if(removing){
  const path=original.path;if(!/^(debs\/)?[^/]+\.deb$/.test(path)||!existing.has(path))throw Error('未找到此版本，已取消。');put(path,{sha:null});
 }else{
  if(!dirty)throw Error('尚未修改任何内容。');
  if(file){
   const slug=s=>s.replace(/[^a-z0-9.+~-]/gi,'-').slice(0,42);
   const path=`debs/${id}_${slug(current.version)}_${slug(current.arch)}.deb`;
   if(existing.has(path))throw Error('同名文件已存在，请核对版本。');
   txt('progress','正在上传安装包，请保持页面打开…');put(path,{sha:await upload(file)});
  }
  for(const [field,suffix] of [['name','.name.txt'],['summary','.summary.txt'],['body','.md']])put('descriptions/'+id+suffix,{content:current[field]+'\n'});
  const logPath='changelogs/'+id+'.md';if(current.changes)put(logPath,{content:current.changes+'\n'});else if(existing.has(logPath))put(logPath,{sha:null});
  if(imagesChanged){
   const old=[original.banner,...original.shots].filter(Boolean);
   for(const o of old){
    if(!(o.path.startsWith('screenshots/'+id+'/')||o.path.startsWith('screenshots/'+id+'-'))||!existing.has(o.path))throw Error('检测到旧版图片命名，请先在仓库按包标识整理图片。');
    put(o.path,{sha:null});
   }
   for(const [i,obj] of [current.banner,...current.shots].entries()){
    if(!obj)continue;txt('progress',`正在处理图片 ${i?i:'横幅'}…`);
    const ext=obj.blob?'jpg':obj.path.split('.').pop();if(!/^(jpe?g|png|webp)$/i.test(ext))throw Error('图片类型不支持。');
    const path=`screenshots/${id}/${i||'banner'}.${ext}`;
    put(path,{sha:obj.blob?await upload(obj.blob):existing.get(obj.path)});
   }
  }
 }
 txt('progress','正在合并修改…');const tree=await api('/git/trees',{base_tree,tree:[...edits.values()]});
 if(tree.sha===base_tree)throw Error('资料与线上相同，无需重复提交。');
 const message=(removing?'Unlist ':file?'Publish ':'Edit ')+id+' '+current.version;
 const next=await api('/git/commits',{message,tree:tree.sha,parents:[parent]});
 await api('/git/refs/heads/main',{sha:next.sha,force:false},'PATCH');pending=next.sha;
 txt('progress','已提交 '+pending.slice(0,7)+'，正在等待 GitHub 部署。\n部署成功后请在列表点「刷新」，再刷新 Sileo。');
 $('runs').hidden=false;$('send').hidden=true;home();$('items').replaceChildren();$('pick').disabled=true;txt('status','部署完成后请点「刷新」。');
}
$('send').onclick=async()=>{
 if(!token){$('auth').showModal();return}
 busy=$('send').disabled=true;$('sheet').querySelector('[data-close]').disabled=true;
 try{await publish()}catch(err){txt('progress',err.message+' 若网络中断，请先核对部署记录。');$('runs').hidden=false}
 finally{busy=$('send').disabled=false;$('sheet').querySelector('[data-close]').disabled=false}
};
window.addEventListener('pagehide',()=>{token='';$('key').value='';txt('connect','连接 GitHub');sendTitle()});
})();
