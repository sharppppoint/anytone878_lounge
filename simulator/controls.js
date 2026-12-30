// This file is inlined in the same closure as app.js. No hardware I/O.
const ui=new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob('WASM_BASE64'),c=>c.charCodeAt(0)))).exports;
const menuData=MENU_DATA, keyID={up:15,down:16,cw:17,ccw:18,menu:13,exit:14,'#':12,'#L':12,'*':11};
let locked=false,txActive=false,txStartTime=0,txMHz=0,previousTx=null;
function flags(){return (mode()==='DMR'?1:0)|(ais()?2:0)|(s.tnc?4:0)|(locked?8:0)|(txActive?16:0)|(page==='scan'?32:0)}
function menuRows(){
 const f=flags(),n=ui.ui_count(f),out=[];
 for(let i=0;i<n;i++){
  let id=ui.ui_item(f,i),[,key,name,ico]=menuData.find(v=>v[0]===id);
  let j=key=='channels'?Math.max(0,channelList().indexOf(main().ch)):key=='zone'?main().zone:key=='groups'?s.tg:0;
  let entry=go(name,key,ico,j);
  if(key=='scope')entry.run=startScope;
  if(key=='tnc'){entry.run=toggleTnc;entry.val=s.tnc}
  out.push(entry)
 }
 return out
}
function lockKey(){
 if(txActive)return;
 locked=!locked;
 $('lock').setAttribute('aria-pressed',String(locked));$('lock').textContent=locked?'解锁':'锁键';
 $('panel').inert=locked;$('radio').classList.toggle('locked',locked);
 toast(locked?'键盘已锁 · 按解锁键恢复':'键盘已解锁');refresh()
}
function showKeyboard(){
 if(locked||txActive)return;
 const b=modal('<form id="padform"><div class="flex"><h3>输入频率</h3><small>VFO · MHz</small></div><input id="mhz" aria-label="频率 MHz" inputmode="decimal" maxlength="9" autocomplete="off"/><div class="pad"></div><p id="err"></p><div class="buttons"><button type="button" data-close>取消</button><button>调谐</button></div></form>');
 const field=$('mhz');field.placeholder=fmt(freq());
 for(let n of ['1','2','3','4','5','6','7','8','9','.','0','⌫']){
 let e=document.createElement('button');e.type='button';e.textContent=n;e.onclick=()=>{if(n=='⌫')field.value=field.value.slice(0,-1);else if(field.value.length<9)field.value+=n};b.querySelector('.pad').append(e)
 }
 field.focus();
 $('padform').onsubmit=e=>{e.preventDefault();let str=field.value.trim();if(/^\d{4,8}$/.test(str))str=str.slice(0,3)+'.'+str.slice(3);
 let f=Number(str);if(!/^\d{3}(\.\d{1,5})?$/.test(str)||!(f>=131&&f<=178||f>=200&&f<=286||f>=393&&f<=572))return $('err').textContent='模拟频段 131–178、200–286 或 393–572 MHz';
 b.close();tune(f);refresh()}
}
function ptt(down,cancel=false){
 if(down){
  if(txActive||$('box').open)return;
  let res=ui.ui_event_for(24,flags(),0,page==='home');
  if(res!==8)return toast(locked?'键盘已锁':ais()?'AIS 频点仅接收':'TNC 模式占用');
  if(!['home','call','scope','scan','game'].includes(page))return toast('请先返回待机');
  let f=page==='scan'?scanPTTFreq():freq()+channelOffset();
  if(!Number.isFinite(f)||ais(f))return toast('此频点仅接收');
  if(page=='scan')stopScan();
  home();toast('');previousTx=null;txMHz=f;txStartTime=now();packetPTT(true);txActive=true;stockEvent('txStart');
 }else{
  if(!txActive)return;
  txActive=false;stockEvent('txEnd');if(!cancel)packetPTT(false);
  previousTx={f:fmt(txMHz),ms:Math.round(now()-txStartTime)};
  toast((cancel?'中止模拟':'模拟结束')+' · '+(previousTx.ms/1000).toFixed(1)+' s',1250)
 }
 $('radio').classList.toggle('onair',txActive);$('panel').inert=txActive||locked;backlight=now();save();refresh()
}
function txScreen(t){
 header('模拟发射',mode(),'channel');text(fmt(txMHz),80,47,27,white,'center',146,610);
 text('TX  ·  '+((t-txStartTime)/1000).toFixed(1)+' s',80,72,16,red,'center',145);
 for(let i=0;i<24;i++)rect(9+6*i,90,4,9,i<13+6*Math.sin(t/140)+4*Math.sin(t/58)?red:line);
 footer('松开停止','离线')
}
const pttKey=$('ptt');
pttKey.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();pttKey.setPointerCapture(e.pointerId);ptt(true)};
pttKey.onpointerup=()=>ptt(false);pttKey.onpointercancel=pttKey.onlostpointercapture=()=>ptt(false,true);
pttKey.oncontextmenu=e=>e.preventDefault();
$('lock').onclick=lockKey;$('keypad').onclick=showKeyboard;
addEventListener('keydown',e=>{
 if($('box').open||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)ptt(true)}
 if(e.key.toLowerCase()==='l'&&!e.repeat)lockKey()
});
addEventListener('keyup',e=>{if(e.code==='Space')ptt(false)});
addEventListener('blur',()=>ptt(false,true));
document.addEventListener('visibilitychange',()=>{if(document.hidden)ptt(false,true)});
function bootExtensions(){
 previousTx=null;txActive=false;locked=false;$('lock').setAttribute('aria-pressed','false');$('lock').textContent='锁键';$('panel').inert=false;
 $('radio').classList.remove('locked','onair');lastNav='';lastPanel='';
 scanInit();packetInit();stockInit();initShips();
 if(!s.modernV3){s.high=Math.floor((s.high||0)/10);s.modernV3=1}
 save()
}
