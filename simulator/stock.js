// Local codeplug fixtures only. No host Bluetooth, microphone or device APIs.
const stockLabels={sms:'短信',roam:'漫游',moni:'数字监听',btmenu:'蓝牙',recorder:'录音',device:'设备信息',satellites:'卫星状态',smsList:'短信记录',message:'短信内容',smsTo:'选择收件人',audioLog:'通话录音',player:'模拟回放',peers:'可用设备',roamSites:'漫游站点',gpsSky:'卫星信号'};
let smsBox=0,currentMail,editBody='',currentClip,clipStart=0,playTime=0,playMark=0,playing=false,activeVoice,roamAt=0;
const stationNames=['城区数字站','社区热点','城际数字站'],btPeers=['BT Headset 01','BT PTT 02'],clockText=()=>new Date().toTimeString().slice(0,8);
function stockInit(){
 s.mail??=[[{from:1,text:'请在本地组守听。',time:clockText()}],[],[]];
 s.voiceLog??=[];s.monitor??=0;s.monitorCC??=true;s.monitorTG??=true;s.slotHold??=false;s.btPair??='';s.btLink??=false;
 s.roam??=false;s.site??=0;s.autoRecord??=false;
 playing=false;activeVoice=null;roamAt=now()+12000;editBody='';playTime=0
}
function mailEntry(box,to,text){
 let m={from:to,text,time:clockText()};s.mail[box].unshift(m);s.mail[box].length=Math.min(s.mail[box].length,32);save();return m
}
function compose(text=''){
 const b=modal('<form><h3>编辑短信</h3><p>最多 144 字，仅在模拟器内处理。</p><textarea rows="4" maxlength="144" aria-label="正文"></textarea><div class="buttons"><button type="button" data-close>取消</button><button type="button" id="draft">存草稿</button><button>收件人</button></div></form>');
 const area=b.querySelector('textarea');area.value=text;area.focus();
 function accept(){editBody=area.value.trim();if(!editBody){area.focus();return false}b.close();return true}
 $('draft').onclick=()=>{if(accept()){mailEntry(2,0,editBody);toast('已存草稿');refresh()}};
 b.querySelector('form').onsubmit=e=>{e.preventDefault();if(accept()){open('smsTo');refresh()}}
}
function setSite(i){const ch=[0,2,10][i];s.site=i;zoneSet(2,ch);roamAt=now()+12000;toast('已切换 '+stationNames[i])}
function stockRows(){
 switch(page){
 case 'sms':return [item('写短信',()=>compose(),'›'),...['收件箱','已发送','草稿箱'].map((n,i)=>item(n,()=>{smsBox=i;open('smsList')},String(s.mail[i].length))),item('模拟收到短信',()=>{mailEntry(0,2,'已收到，信号良好。');smsBox=0;open('smsList')})];
 case 'smsTo':return contacts.map((n,i)=>item(n,()=>{mailEntry(1,i,editBody);editBody='';route('sms');smsBox=1;open('smsList');toast('已模拟发送')},String(4600001+i)));
 case 'smsList':return s.mail[smsBox].map(m=>item(smsBox===2?m.text.slice(0,8):contacts[m.from],()=>{currentMail=m;open('message')},m.time));
 case 'message':return [item(smsBox===2?'编辑草稿':'查看全文',()=>compose(currentMail.text),'›'),...Array.from(currentMail.text.match(/[^]{1,10}/g)||[],v=>item(v,()=>compose(currentMail.text))),item('删除本条',()=>{s.mail[smsBox]=s.mail[smsBox].filter(m=>m!==currentMail);back()})];
 case 'roam':return [item('自动漫游',()=>{s.roam=!s.roam;roamAt=now()+12000},s.roam),go('漫游站点','roamSites'),item('选择较强站',()=>setSite((s.site+1)%3),stationNames[s.site])];
 case 'roamSites':return stationNames.map((n,i)=>item(n,()=>setSite(i),s.site===i?'✓':fmt(channels[[0,2,10][i]][1])));
 case 'moni':return [selectOpt('监听模式','monitor',['关闭','单时隙','双时隙']),sw('匹配色码','monitorCC'),sw('匹配组号','monitorTG'),sw('时隙保持','slotHold'),item('模拟异组来电',()=>{if(!s.monitor||s.monitorTG||s.monitorCC||s.monitor===1&&chData().ts!==1)return toast('已按监听规则过滤');call(2);toast('异组来电 · 时隙 1')})];
 case 'btmenu':return [item('开启蓝牙',()=>{s.bt=!s.bt;if(!s.bt)s.btLink=false},s.bt),item('搜索设备',()=>{if(s.bt)open('peers');else toast('请先开启蓝牙')},'›'),item(s.btLink?'断开连接':'连接设备',()=>{if(s.bt&&s.btPair)s.btLink=!s.btLink;else toast('请先开机并配对')},s.btPair||'未配对'),item('取消配对',()=>{s.btPair='';s.btLink=false})];
 case 'peers':return btPeers.map(n=>item(n,()=>{s.btPair=n;s.btLink=true;back();toast('模拟配对成功')},s.btPair===n?'✓':'配对'));
 case 'recorder':return [sw('自动记录','autoRecord'),go('通话记录','audioLog'),item('模拟来电',()=>call(1))];
 case 'audioLog':return s.voiceLog.map(m=>item(m.who,()=>{currentClip=m;playTime=0;playing=false;open('player')},m.time));
 case 'player':return [item(playing?'暂停':'回放',()=>{if(playTime>=currentClip.len)playTime=0;playing=!playing;playMark=now()},(playTime/1000).toFixed(1)+' s'),item('从头开始',()=>{playTime=0;playing=true;playMark=now()}),item('删除本条',()=>{playing=false;s.voiceLog=s.voiceLog.filter(m=>m!==currentClip);back()})];
 case 'device':return [['机型','D878UV II'],['版本基线','V4.00'],['设计','Modern 03'],['界面核心','C / WASM'],['运行方式','离线模拟'],['信道数',channels.length],['分区数',zones.length]].map(([n,v])=>item(n,()=>toast(n+' · '+v),String(v)));
 case 'satellites':return [sw('开启 GPS','gps'),item('定位状态',()=>open('gpsinfo'),s.gps?'模拟 3D':'关闭'),go('卫星信号','gpsSky'),go('本机坐标','gpsinfo')];
 case 'gpsSky':return s.gps?['G03','G08','G17','G25','B04','B09','B19','B24'].map((n,i)=>item(n,()=>toast('示例卫星 '+n),[37,42,33,39,38,43,29,31][i]+' dBHz')):[item('GPS 已关闭',()=>s.gps=true,'开启')];
 default:return null
 }}
function stockEvent(kind){
 if(kind==='txStart'||kind==='call')activeVoice=s.autoRecord?{time:clockText(),who:kind==='call'?contacts[person]:'PTT',f:fmt(kind==='call'?freq():txMHz),start:now()}:null;
 else if(activeVoice){s.voiceLog.unshift({...activeVoice,len:Math.max(500,Math.round(now()-activeVoice.start))});s.voiceLog.length=Math.min(32,s.voiceLog.length);activeVoice=null;save()}
}
function stockTick(t){
 if(activeVoice&&!txActive&&page!=='call')stockEvent('end');
 if(s.roam&&!txActive&&!locked&&page==='home'&&mode()==='DMR'&&!ais()&&t>=roamAt){setSite((s.site+1)%3);return true}
 if(page!=='player')playing=false;
 if(playing&&t-playMark>125){playTime=Math.min(currentClip.len,playTime+t-playMark);playMark=t;if(playTime>=currentClip.len)playing=false;return true}
 return false
}
function stockHint(){
 if(!stockLabels[page])return null;
 let title=stockLabels[page],tag='本机模拟',hint='旋钮选择，菜单确认，返回退出。',stream='';
 if(['recorder','player','audioLog'].includes(page)){hint='开启自动记录后，模拟来电或按住 PTT，结束后可查看回放进度。仅保存时长和频率，不采集声音。';if(page==='player')stream=currentClip.who+' · '+currentClip.f+' MHz    '+Math.floor(playTime/currentClip.len*100)+'%'}
 if(page==='message')stream=currentMail.text;
 if(page==='roam')hint='自动漫游仅在 DMR 待机时按 12 秒周期切换示例站点。';
 if(page==='moni')hint='示例来电在时隙 1，色码和通话组均不同。关闭对应匹配条件并选择双时隙即可接收。';
 if(page==='device')hint='当前显示模拟器配置，未读取手台信息。';
 if(page==='btmenu')hint='虚拟耳机与按键用于练习配对流程，不访问电脑的蓝牙设备。';
 if(page==='gpsSky')hint='卫星信号均为模拟值。与本机定位页面共用 GPS 开关。';
 return {title,tag,hint,stream}
}
