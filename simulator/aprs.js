// Included inside the simulator closure. The radio and the side panel use the same menu entries.
const gpsPoint=()=>[s.gpsLat,s.gpsLon],fixedPoint=()=>[s.fixedLat,s.fixedLon];
const currentPoint=()=>s.beacon?fixedPoint():s.gps?gpsPoint():null;
const coordPair=([lat,lon])=>[Pos.format(lat,true),Pos.format(lon,false)];
const uploadNames=['关闭','模拟 APRS','数字 APRS'],periods=['关闭','30 秒','1 分钟','2 分钟','3 分钟','5 分钟','10 分钟','30 分钟'],ptts=['关闭','按下时','松开时'],powers=['低','中','高','超高'],slots=['跟随信道','时隙 1','时隙 2'];
function previewPacket(){
 let point=currentPoint();
 if(!point)return 'GPS 未定位，请开启 GPS 或选择固定信标。';
 let [lat,lon]=point;
 if(s.upload===2)return 'DMR  ·  '+(s.report+1)+'  /  '+slots[s.slot]+'  ·  '+coordPair(point).join('  ');
 return s.myCall+'>'+s.toCall+(s.path?','+s.path:'')+':!'+Pos.aprs(lat,true)+s.symbol[0]+Pos.aprs(lon,false)+s.symbol[1]+s.comment
}
function configBox(target='path'){
 let b=modal('<form id="cfg"><div class="flex"><h3>模拟 APRS 写频参数</h3><span class="badge">CPS</span></div><p>只保存到本机模拟器。固定点使用十进制度或度分格式，南纬、西经可用负数。</p><div class="fields"></div><div class="presets"></div><p id="err" role="alert"></p><div class="buttons"><button type="button" data-close>取消</button><button id="write">保存参数</button></div></form>');
 let input={};
 const field=(id,label,value,full=false)=>{
  let l=document.createElement('label');l.textContent=label;if(full)l.className='wide';
  const e=input[id]=document.createElement('input');e.id='cfg-'+id;e.value=String(value);e.autocomplete='off';e.spellcheck=false;l.append(e);b.querySelector('.fields').append(l)
 };
 if(target==='gpsLat'){
  b.querySelector('h3').textContent='模拟 GPS 定位';b.querySelector('.badge').textContent='GPS';
  b.querySelector('p').textContent='设置模拟器收到的定位值，用于计算距离与方位。不会获取真实位置。';
  field('gpsLat','GPS 纬度',s.gpsLat);field('gpsLon','GPS 经度',s.gpsLon)
 }else{
  field('myCall','本机呼号与 SSID',s.myCall);field('toCall','目的地址',s.toCall);
  field('fixedLat','固定纬度',s.fixedLat);field('fixedLon','固定经度',s.fixedLon);
  field('path','中继路径 · Digipeater Path',s.path,true);
  for(let p of ['直通','WIDE1-1','WIDE2-1','WIDE1-1,WIDE2-1']){let btn=document.createElement('button');btn.type='button';btn.textContent=p;btn.onclick=()=>{input.path.value=p=='直通'?'':p};b.querySelector('.presets').append(btn)}
  b.querySelector('.fields').append(b.querySelector('.presets'));
  field('txFreq','上报频率 MHz',fmt(s.txFreq));field('symbol','图标代码（表符与图标）',s.symbol);
  field('comment','信标备注',s.comment,true);
  input.comment.maxLength=50;input.symbol.maxLength=2;
 }
 input[target]?.select();
 b.querySelector('form').onsubmit=e=>{
  e.preventDefault();
  try{
   let edits={};
   for(let [k,v] of Object.entries(input)){
    let str=v.value.trim();
    try{
     if(/Lat|Lon/.test(k))edits[k]=Pos.coord(str,k.endsWith('Lat'));
     else if(k=='path')edits[k]=Pos.path(str);
     else if(k=='myCall'||k=='toCall')edits[k]=Pos.call(str);
     else if(k=='txFreq'){let f=Number(str);if(!/^\d{3}(\.\d{1,5})?$/.test(str)||!(f>=131&&f<=178||f>=200&&f<=286||f>=393&&f<=572))throw Error('请输入模拟范围内的 MHz 数值，最多五位小数');edits[k]=f}
     else if(k=='symbol'){if(!/^[\/\\A-Z0-9][!-~]$/.test(str))throw Error('请填写两个字符，例如 /> 或 /[');edits[k]=str}
     else edits[k]=str
    }catch(err){v.focus();throw Error(v.parentNode.firstChild.textContent+' · '+err.message)}
   }
   Object.assign(s,edits);if(target=='gpsLat')s.gps=true;save();b.close();refresh();toast('参数已保存到模拟器')
  }catch(err){$('err').textContent=err.message}
 }
}
function copyFix(){
 if(!s.gps)return toast('请先开启 GPS');
 [s.fixedLat,s.fixedLon]=gpsPoint();save();toast('已保存为固定坐标')
}
function route(k,n=0){home();open('menu',Math.max(0,menuRows().findIndex(a=>a.key===k)));open(k,n)}
function selectOpt(name,key,opts){return item(name,()=>{picker={name,key,opts};open('options',s[key])},opts[s[key]])}
function aprsRows(){
 const edit=(name,key,val)=>item(name,()=>configBox(key),val);
 const records=page=='ships'?s.inbox.filter(m=>m.ship):page=='dinbox'?s.inbox.filter(m=>m.digital):s.inbox.filter(m=>!m.digital);
 switch(page){
 case 'options':return picker.opts.map((v,i)=>item(v,()=>{s[picker.key]=i;back()},s[picker.key]===i?'✓':''));
 case 'aprs':return [
  selectOpt('上报类型','upload',uploadNames),go('模拟 APRS','analog'),go('模拟接收记录','inbox'),go('数字 APRS','digital'),go('数字接收记录','dinbox'),
  selectOpt('上报间隔','period',periods),go('信标位置','beacon'),edit('中继路径','path','CPS'),go('接收设置','reception'),item('信标预览',()=>open('packet'),'›'),go('APRS 短信','aprsSMS'),item('立即上报',()=>sendBeacon('手动上报')),go('上报记录','txlog'),go('清空记录','clearLog')];
 case 'beacon':return [
  item('GPS 位置',()=>s.beacon=0,s.beacon===0?'✓':''),item('固定位置',()=>s.beacon=1,s.beacon===1?'✓':''),
  edit('固定纬度','fixedLat',Pos.format(s.fixedLat,true)),edit('固定经度','fixedLon',Pos.format(s.fixedLon,false)),item('保存当前定位',copyFix),item('GPS 信息',()=>{if(stack.some(x=>x[0]==='gpsinfo'))back();else open('gpsinfo')},'›')];
 case 'gpsmenu':return [sw('开启 GPS','gps'),go('GPS 信息','gpsinfo'),go('信标位置','beacon'),item('模拟定位',()=>configBox('gpsLat'),'›')];
 case 'gpsinfo':return [item('纬度',()=>configBox('gpsLat'),s.gps?Pos.format(s.gpsLat,true):'无定位'),item('经度',()=>configBox('gpsLat'),s.gps?Pos.format(s.gpsLon,false):'无定位'),item('保存固定位置',copyFix),item('信标位置',()=>{if(stack.some(x=>x[0]==='beacon'))back();else open('beacon')},'›')];
 case 'analog':return [
  selectOpt('PTT 上报','ptt',ptts),selectOpt('上报功率','power',powers),edit('上报频率','txFreq',fmt(s.txFreq)),edit('上报备注','comment',s.comment||'无'),
  edit('本机呼号','myCall',s.myCall),edit('目的地址','toCall',s.toCall),edit('中继路径','path',s.path||'直通'),edit('图标代码','symbol',s.symbol),go('接收设置','reception')];
 case 'digital':return [sw('PTT 上报','dptt'),selectOpt('上报信道','report',Array.from({length:8},(_,i)=>'信道 '+(i+1))),selectOpt('上报时隙','slot',slots),go('数字接收记录','dinbox')];
 case 'reception':case 'chanset':return [
  item('APRS 接收',()=>s.aprs[rxKey()]=!aprs(),aprs()),sw('呼号过滤','filter'),sw('位置报告','position'),go('模拟接收记录','inbox'),go('接收名单','allowlist'),sw('报文校验','verify')];
 case 'aismenu':return [
  ...[7,8].map((n,i)=>item('AIS '+(i+1),()=>{zoneSet(4,n);home()},fmt(channels[n][1]))),
  go('船舶记录','ships'),go('全部接收记录','inbox'),go('接收设置','reception')];
 case 'inbox':case 'ships':case 'dinbox':return records.map(m=>item(m.ship?'AIS '+m.number.slice(-6):m.name,()=>{record=m;part=0;open('record')},m.stamp));
 default:return null
 }
}
function sampleDigital(){
 let m={name:'N0TEST',digital:true,stamp:new Date().toTimeString().slice(0,5),f:fmt(freq()),lat:'39° 54.26 N',lon:'116° 23.51 E',course:'094°',spd:'35 km/h'};
 s.inbox.unshift(m);s.inbox.length=Math.min(s.inbox.length,40);record=m;part=0;open('record')
}
function beaconScreen(){
 header('信标预览',s.upload===2?'DMR':'APRS','gps');
 let p=currentPoint(),pair=p?coordPair(p):['无定位','无定位'];
 info([['位置来源',s.beacon?'固定位置':'GPS'],['纬度',pair[0]],['经度',pair[1]],s.upload===2?['上报时隙',slots[s.slot]]:['中继路径',s.path||'直通']]);footer('设置')
}
function bearingInfo(m){
 if(!s.gps)return ['无定位','—'];
 try{let r=Pos.relative(...gpsPoint(),Pos.coord(m.lat,true),Pos.coord(m.lon,false));return [r.km.toFixed(1)+' km',r.km<.0001?'—':String(Math.round(r.deg)%360).padStart(3,'0')+'°']}catch{return ['—','—']}
}
let picker;
const extras={gpsmenu:'GPS 定位',gpsinfo:'GPS 信息',aismenu:'AIS 船舶',ships:'船舶记录',analog:'模拟 APRS',digital:'数字 APRS',beacon:'信标位置',reception:'接收设置',chanset:'信道设置',packet:'信标预览',dinbox:'数字接收记录',options:'选择'};
