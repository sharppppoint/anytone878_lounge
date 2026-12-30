const scanLabels={scanLists:'扫描列表',scanEdit:'列表设置',members:'成员信道',priority:'优先信道',scanRegion:'扫描范围',chanType:'信道类型'};
let listNo=0,priorityField=0;
const originalChannels=channels.map(a=>a.slice());
function scanInit(){
 s.channelData??=originalChannels.map(([name,f,m],i)=>({name,f,m,off:i===1?-5:0,cc:1,ts:2,tone:'关闭'}));
 s.channelData.forEach((v,i)=>{channels[i]=[v.name,v.f,v.m]});
 s.lists??=zones.map(([name,l],i)=>({name,ids:[...l,channels.findIndex((_,j)=>!l.includes(j)&&j!==7&&j!==8)],p:[-1,-1],resume:0,revert:0}));
 s.listMap??=channels.map((c,i)=>zones.findIndex(z=>z[1].includes(i)));
 s.bandScan??={lo:438.2,hi:438.8,step:12.5};s.rangeEdited??=false
}
const chData=()=>s.channelData[main().ch],channelOffset=()=>main().vfo?0:chData().off,digitalBadge=()=> 'C'+chData().cc+' T'+chData().ts;
function scanInput(title,fields,done){
 const b=modal('<form><h3></h3><div class="fields"></div><p id="err" role="alert"></p><div class="buttons"><button type="button" data-close>取消</button><button>保存</button></div></form>');
 b.querySelector('h3').textContent=title;const nodes=fields.map(([name,v])=>{let l=document.createElement('label'),i=document.createElement('input');l.textContent=name;i.value=v;l.append(i);b.querySelector('.fields').append(l);return i});
 b.querySelector('form').onsubmit=e=>{e.preventDefault();try{done(...nodes.map(i=>i.value.trim()));b.close();save();refresh()}catch(err){$('err').textContent=err.message}}
}
const scanValid=f=>/^\d{3}(\.\d{1,5})?$/.test(String(f))&&(f>=131&&f<=178||f>=200&&f<=286||f>=393&&f<=572);
function changeChannel(){
 if(main().vfo||[7,8].includes(main().ch))return toast('请在普通记忆信道编辑');
 let c=chData();
 scanInput('信道参数',[['名称',c.name],['接收 MHz',c.f],['发射频差 MHz',c.off],['色码 0–15',c.cc],['时隙 1 或 2',c.ts],['模拟亚音 Hz 或关闭',c.tone]],(name,f,off,cc,ts,tone)=>{
 if(!name||name.length>16||!scanValid(f)||ais(+f)||!off||!scanValid(+(+f+ +off).toFixed(5))||ais(+f+ +off)||!/^\d+$/.test(cc)||+cc>15||!/^([12])$/.test(ts)||!(tone=='关闭'||+tone>=60&&+tone<=260))throw Error('检查名称、频率、色码、时隙和亚音。AIS 保留为接收频点。');
 Object.assign(c,{name,f:+f,off:+off,cc:+cc,ts:+ts,tone});scanInit();onTune()
 })
}
function editRange(){
 let r=s.bandScan;scanInput('VFO 扫描范围',[['下限 MHz',r.lo],['上限 MHz',r.hi],['步进 kHz',r.step]],(lo,hi,step)=>{
 if(!scanValid(lo)||!scanValid(hi)||+lo>=+hi||Math.floor(+lo/100)!==Math.floor(+hi/100)&&!(+lo>=393&&+hi<=572)||!([2.5,5,6.25,10,12.5,20,25,50,100].includes(+step))||+hi- +lo<+step/1000)throw Error('使用同一频段的有效范围和标准步进，如 12.5 kHz');
 s.bandScan={lo:+lo,hi:+hi,step:+step};s.rangeEdited=true
 })
}
const listFor=()=>s.lists[s.listMap[main().ch]??0],resumeNames=['定时恢复','载波消失','遇信号停扫'],revertNames=['起始信道','当前信道','停留时回呼'];
function scanRows(){
 if(!s.lists)return null;
 let l=s.lists[listNo]||s.lists[0];
 switch(page){
 case 'chanset':return [item('信道参数',changeChannel,chan()[0]),item('模式',()=>{if(main().vfo||ais()||s.tnc)return toast('请在普通记忆信道编辑');chData().m=mode()==='FM'?'DMR':'FM';scanInit()},mode()),item('接收频率',main().vfo?showKeyboard:changeChannel,fmt(freq())),item('发射频差',changeChannel,String(channelOffset())),item('色码和时隙',changeChannel,digitalBadge()),item('亚音',changeChannel,chData().tone),go('APRS 接收设置','reception'),go('扫描列表','scanLists'),go('静噪等级','sq','',s.sq)];
 case 'scanmenu':return [item('开始扫描',()=>startScan(),main().vfo?'VFO':'CH'),go('扫描列表','scanLists'),item('扫描范围',editRange,s.rangeEdited?s.bandScan.step+' kHz':'VFO'),go('静噪等级','sq','',s.sq),item('扫描状态',()=>toast('高速扫描和同区保留已启用'),'高速')];
 case 'scanLists':return s.lists.map((l,i)=>item(l.name,()=>{listNo=i;open('scanEdit')},listFor()===l?'当前':l.ids.length+' 个'));
 case 'scanEdit':return [item('用于此信道',()=>{if(main().vfo)return toast('请先切换到信道');s.listMap[main().ch]=listNo;toast('已关联 '+chan()[0])},listFor()===l?'✓':''),go('成员信道','members'),...[0,1].map(n=>item('优先信道 '+(n+1),()=>{priorityField=n;open('priority')},l.p[n]<0?'无':channels[l.p[n]][0])),item('扫描恢复',()=>l.resume=(l.resume+1)%3,resumeNames[l.resume]),item('发射回退',()=>l.revert=(l.revert+1)%3,revertNames[l.revert])];
 case 'members':return channels.map(([name],i)=>item(name,()=>{if(l.ids.includes(i)){if(l.ids.length<=1)return toast('至少保留一个信道');l.ids=l.ids.filter(n=>n!==i);l.p=l.p.map(n=>n==i?-1:n)}else l.ids.push(i)},l.ids.includes(i)));
 case 'priority':return [-1,...l.ids].map(i=>item(i<0?'关闭':channels[i][0],()=>{if(i>=0&&l.p[1-priorityField]==i)l.p[1-priorityField]=-1;l.p[priorityField]=i;back()},l.p[priorityField]===i?'✓':''));
 default:return null
 }}
function startScan(test=false,cross=false){
 if(test&&main().vfo)vm();
 const l=listFor(),a=l.ids.slice(),base=main().ch;
 let pos=a.indexOf(base);if(pos<0)pos=0;
 if(test){let n=a.findIndex(i=>cross?!channelList().includes(i):channelList().includes(i)&&i!==base);if(n<0)return toast('本列表无此类成员');pos=n}
 home();scene=test?'stay':'scan';let r=s.rangeEdited?s.bandScan:{lo:freq(),hi:Math.min(freq()+.6,freq()<200?178:freq()<300?286:572),step:12.5};
 scan={base,start:freq(),list:a,pos,cursor:pos,hold:test,ct:0,tick:now()+130,vfo:main().vfo,r,config:l,signal:-113,turn:0};
 page='scan'
}
function scanCh(){return scan.list[scan.pos]}
function scanFreq(){return scan.vfo?+(scan.r.lo+scan.ct*scan.r.step/1000).toFixed(5):channels[scanCh()][1]}
function outside(){return !scan.vfo&&!channelList().includes(scanCh())}
function stopScan(){let cross=outside();if(scan.vfo)vfo(scanFreq());else if(!cross)zoneSet(main().zone,scanCh());home();toast(cross?'跨区 · 返回起始信道':'已保留 '+fmt(freq()),1800)}
function scanPTTFreq(){
 if(scan.vfo)return scanFreq();
 let ch=scan.config.revert===1||scan.config.revert===2&&scan.hold?scanCh():scan.base;
 return +(channels[ch][1]+s.channelData[ch].off).toFixed(5)
}
function scanInfo(){return (scan.vfo?scan.r.step+' kHz':scan.config.name)+'   '+scan.signal+' dBm   SQ '+s.sq+'   '+(scan.hold?'停留':resumeNames[scan.config.resume])}
function scanTick(t){
 if(t<scan.tick)return;
 if(scan.hold){if(!scan.until||t<scan.until)return;scan.hold=false;scan.until=0}
 scan.turn++;
 if(scan.vfo)scan.ct=(scan.ct+1)%(Math.floor((scan.r.hi-scan.r.lo)*1000/scan.r.step+.0001)+1);
 else{
 let pr=scan.config.p.filter(x=>x>=0);
 if(pr.length&&scan.turn%2===0)scan.pos=scan.list.indexOf(pr[(scan.turn/2-1)%pr.length]);
 else scan.pos=scan.cursor=wrap(scan.cursor+1,scan.list.length)
 }
 scan.signal=-119+Math.floor(12*Math.abs(Math.sin(scan.turn*3.79)))+(scan.turn%13===7?32:0);
 scan.tick=t+120;
 if(scan.signal>-117+s.sq*4&&(scan.vfo||s.channelData[scanCh()].tone==='关闭'||scan.turn%2===0)){
 if(scan.config.resume===2){stopScan();refresh();return}
 scan.hold=true;scan.until=t+(scan.config.resume===1?1300:2300)
 }
}
