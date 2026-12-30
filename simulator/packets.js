// Local event model, not a radio driver. Never requests device access.
let dueAt=Infinity,periodSig='',ackDue=Infinity,packetDetail,tncDue=0,busyUntil=0;
const packetLabels={txlog:'上报记录',txdetail:'事件详情',allowlist:'接收名单',aprsSMS:'APRS 短信',aprsLetters:'短信记录',tncMonitor:'帧监视',tncLog:'KISS 记录',clearLog:'清空记录'};
function packetInit(){
 s.events??=[];s.allow??=['N0DEMO-9'];s.verify??=true;s.letters??=[];s.klog??=[];s.kstats??={rx:0,tx:0,drop:0};
 periodSig='';dueAt=ackDue=Infinity;busyUntil=0;tncDue=0;
 for(let m of s.letters)if(m.status==='等 ACK')m.status='未确认'
}
function packetAllowed(m,valid=true){
 if(s.verify&&!valid)return false;
 if(!s.position)return false;
 if(!m.ship&&!main().vfo&&chData().tone!=='关闭'&&chData().tone!=='88.5')return false;
 return !s.filter||s.allow.includes(m.ship?m.number.slice(-6):m.name)
}
const pktTime=()=>new Date().toTimeString().slice(0,8);
function appendLog(a,obj,max=40){a.unshift({time:pktTime(),...obj});a.length=Math.min(a.length,max);save()}
function reasonForPacket(){
 if(ais()||ais(s.txFreq)&&s.upload===1)return 'AIS 禁发';
 if(s.tnc)return 'TNC 占用';
 if(page==='scope'||page==='scan'||page==='call'||txActive||now()<busyUntil)return '信道忙';
 if(!currentPoint())return 'GPS 未定位';
 return ''
}
function sendBeacon(source){
 let why=!s.upload?'上报已关闭':reasonForPacket(),ok=!why;
 const item={name:source,status:why||'模拟完成',raw:previewPacket(),meta:s.upload===2?'DMR · 信道 '+(s.report+1)+' · '+slots[s.slot]:fmt(s.txFreq)+' MHz · '+powers[s.power]+'功率'};
 appendLog(s.events,item);
 if(page!=='game')toast(source+' · '+item.status,1400);
 return ok
}
function packetPTT(down){
 if(s.upload===1&&s.ptt===(down?1:2)||s.upload===2&&s.dptt&&!down)sendBeacon(down?'按下 PTT':'松开 PTT')
}
function kissEvent(kind,raw,status){
 let n=kind==='RX'?'rx':kind==='TX'?'tx':'drop';s.kstats[n]++;
 appendLog(s.klog,{name:kind,raw,status,meta:fmt(freq())+' MHz · KISS 文本样例'})
}
function packetKissRX(m){kissEvent('RX',m.raw,'已接收')}
function queueKiss(){
 if(!s.tnc)return toast('请先开启 TNC');
 if(tncDue)return toast('已有一帧等待中');
 if(ais()||channelOffset()!==0){kissEvent('DROP','模拟主机帧',ais()?'AIS 禁发':'中继频差');return toast('模拟帧已拒绝')}
 tncDue={due:now()+500,f:freq(),data:s.myCall+'>APRS:>LOCAL KISS TEST'};toast('已加入模拟队列')
}
function packetTick(t){
 let changed=false;
 let sig=s.upload+'-'+s.period;
 if(periodSig!==sig){
  periodSig=sig;dueAt=s.upload&&s.period?t+[0,30,60,120,180,300,600,1800][s.period]*1000:Infinity;changed=true
 }
 if(t>=dueAt){dueAt=t+[0,30,60,120,180,300,600,1800][s.period]*1000;sendBeacon('定时上报');changed=true}
 if(t>=ackDue){ackDue=Infinity;for(let m of s.letters)if(m.status==='等 ACK')m.status='模拟 ACK';save();changed=true}
 if(tncDue&&(t>=tncDue.due||!s.tnc)){
  if(!s.tnc||channelOffset()!==0||freq()!==tncDue.f||ais())kissEvent('DROP',tncDue.data,'状态变更');
  else if(t<busyUntil||txActive||page==='call'||page==='scope'||page==='scan')return changed;
  else kissEvent('TX',tncDue.data,'模拟完成');
  tncDue=0;changed=true
 }
 if(busyUntil&&t>=busyUntil){busyUntil=0;changed=true}
 return changed
}
function editAllow(){
 if(s.allow.length>=32)return toast('接收名单已满');
 scanInput('添加呼号和 SSID',[['完整呼号或船舶编号后六位','N0TEST-7']],v=>{
  const name=Pos.call(v);if(s.allow.includes(name))throw Error('名单中已有此项');s.allow.push(name)
 })
}
function packetMessage(){
 scanInput('APRS 短信',[['接收呼号与 SSID','N0DEMO-9'],['正文（最多 67 字符）','']],(to,raw)=>{
  let name=Pos.call(to);if(!raw||raw.length>67)throw Error('请填写 1 至 67 个字符');
  let why=ais()||ais(s.txFreq)?'AIS 禁发':s.tnc?'TNC 占用':busyUntil>now()?'信道忙':'';
  appendLog(s.letters,{name,status:why||'等 ACK',raw,meta:'模拟发出 · '+s.myCall});
  if(!why)ackDue=now()+1750;toast(why||'等待模拟 ACK')
 })
}
function logRows(a){return a.map(m=>item(m.name,()=>{packetDetail=m;open('txdetail')},m.status))}
function packetRows(){
 switch(page){
 case 'txlog':return logRows(s.events);
 case 'txdetail':return [item('时间',()=>{},packetDetail.time),item('状态',()=>{},packetDetail.status),...((packetDetail.meta+' '+packetDetail.raw).match(/[^]{1,14}/g)||[]).map(x=>item(x,()=>toast(x)))];
 case 'aprsSMS':return [item('写短信',packetMessage,'›'),go('短信记录','aprsLetters'),item('模拟收到短信',()=>{
  if(ais()||mode()!=='FM'||!aprs())return toast('请先选择开启 APRS 的模拟信道');
  if(s.filter&&!s.allow.includes('N0DEMO-9'))return toast('呼号已过滤');
  appendLog(s.letters,{name:'N0DEMO-9',raw:'收到位置报告，信号良好。',status:s.tnc?'已接收':'已回 ACK',meta:'模拟接收 · '+s.myCall});open('aprsLetters')
 })];
 case 'aprsLetters':return logRows(s.letters);
 case 'allowlist':return [item('添加呼号',editAllow,s.allow.length+' / 32'),...s.allow.map((n,i)=>item(n,()=>{s.allow.splice(i,1);idx=Math.min(idx,s.allow.length)},'移除'))];
 case 'clearLog':return ['模拟与船舶','数字 APRS','上报事件','APRS 短信'].map((n,i)=>item(n,()=>{
  const b=modal('<h3>清空'+n+'记录？</h3><p>仅清除选定类别，其他记录会保留。</p><div class="buttons"><button data-close>取消</button><button id="eraseLog">清空</button></div>');
  $('eraseLog').onclick=()=>{if(i<2)s.inbox=s.inbox.filter(x=>!!x.digital!==(i===1));else if(i===2)s.events=[];else s.letters=[];b.close();save();refresh();toast('已清空')}
 },'›'));
 case 'tncMonitor':return [item('TNC Mode',toggleTnc,s.tnc),item('接收样例帧',()=>s.tnc?receive(false,true):toast('请先开启 TNC'),'RX '+s.kstats.rx),item('主机样例帧',queueKiss,'TX '+s.kstats.tx),item('模拟信道忙',()=>busyUntil=busyUntil?0:now()+6500,busyUntil?'忙':'空闲'),go('帧记录','tncLog'),item('清零统计',()=>{s.kstats={rx:0,tx:0,drop:0};s.klog=[]},'丢弃 '+s.kstats.drop)];
 case 'tncLog':return logRows(s.klog);
 default:return null
 }
}
function packetHint(){
 if(!packetLabels[page])return null;
 let hint='选择一条记录查看时间、状态和内容。',stream='',tag='离线记录';
 if(page==='tncMonitor'){tag=tncDue?'等待空闲':s.tnc?'KISS · 模拟':'TNC 已关闭';hint='主机样例帧将在信道空闲后完成。带频差的信道和 AIS 会被拒绝。这里不打开真实串口。';stream=s.klog.slice(0,3).map(m=>m.time+' '+m.name+' '+m.raw).join('\n')}
 if(page==='allowlist')hint='最多 32 项，启用过滤后只接收匹配的呼号及 SSID。选择已有条目可移除。';
 if(page==='txdetail')stream=[packetDetail.name+' · '+packetDetail.status,packetDetail.meta,packetDetail.raw].join('\n');
 if(page==='txlog'){tag=s.events.length+' 条';hint='定时、PTT 与手动上报的模拟结果。关闭或拒绝原因会保存在本机。';stream=s.events[0]?.raw||''}
 if(page==='aprsSMS')hint='收发短信使用本机虚构样本，等待约两秒可查看模拟 ACK。';
 if(page==='clearLog')hint='选择需要清空的类别后确认。动态船位仅在本次监听期间保留。';
 return {title:packetLabels[page],tag,hint,stream}
}
