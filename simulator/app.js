(()=>{
'use strict';
const $=id=>document.getElementById(id),lcd=$('lcd'),ctx=lcd.getContext('2d'),now=()=>performance.now(),wrap=(v,n)=>(v%n+n)%n,fmt=f=>f.toFixed(5),pad=n=>String(n).padStart(2,'0');

const channels=[
 ['本地直频',438.5,'DMR'],['北京中继',439.75,'FM'],['数字热点',433.55,'DMR'],['应急守听',145.5,'FM'],['远程中继',145.625,'FM'],['备用直频',438.525,'FM'],['APRS 站点',144.64,'FM'],['AIS 1',161.975,'FM'],['AIS 2',162.025,'FM'],['城市守听',438.75,'FM'],['数字直频',438.4,'DMR'],['模拟直频',145.475,'FM']
];
const zones=[['北京城区',[0,1,2,3,4,5,6]],['京津冀',[9,3,4,0,10]],['数字热点',[2,0,10]],['模拟直频',[11,3,5,6]],['水上接收',[7,8,6]]],
groups=[['本地通话',9],['中国全国',460],['北京',46001],['全球通话',91],['亚太通话',92],['测试组',9990]],
contacts=['N0CALL','N0TEST','N0DEMO','N0RADIO','N0APRS','N0KITCHEN'],levels=[100,80,60,40,20],delays=['5 秒','10 秒','15 秒','30 秒','常亮'],
fnKeys=['PF1','PF2','PF3','P1','P2'],fnNames=['无','扫描','切换 A/B','VFO / 信道','切换功率','Predicting','静噪等级','GPS 信息','GPS 开关','APRS 设置','模拟接收记录','分区','通话组','蓝牙','录音','短信','双守候','按键锁','AIS 船舶','设备信息','数字监听','漫游','扫描列表','卫星状态','信标预览','呼叫记录'];
const initial=()=>({gpsLat:39.9042,gpsLon:116.4074,fixedLat:39.9139,fixedLon:116.3917,beacon:0,myCall:'N0CALL-7',toCall:'APRS',path:'WIDE1-1,WIDE2-1',symbol:'/[',comment:'878 UV II',txFreq:144.64,upload:0,period:0,ptt:0,dptt:false,power:0,report:0,slot:0,side:0,radios:[{zone:0,ch:0,vfo:false,f:438.5},{zone:0,ch:4,vfo:false,f:145.625}],tg:1,dual:true,gps:true,bt:false,sound:true,brightness:80,delay:4,hi:true,filter:false,position:true,aprs:{6:true},tnc:false,sq:3,speed:2,bindings:{PF1:1,PF2:2,PF3:3,P1:5,P2:4},inbox:[],calls:[1,2,0],high:0});
const storeKey='878-kitchen-sim-v2';
let s=initial();try{Object.assign(s,JSON.parse(localStorage.getItem(storeKey)||'{}'))}catch{}
function save(){try{localStorage.setItem(storeKey,JSON.stringify(s))}catch{}}
const main=()=>s.radios[s.side],other=()=>s.radios[1-s.side],chan=(r=main())=>channels[r.ch],freq=(r=main())=>r.vfo?r.f:chan(r)[1],ais=(f=freq())=>!!ui.ui_ais(Math.round(f*100000)),dual=()=>s.dual&&!s.tnc&&!ais(),mode=(r=main())=>r===main()&&(s.tnc||ais())?'FM':r.vfo?'FM':chan(r)[2],rxKey=()=>main().vfo?'vfo'+s.side:main().ch,aprs=()=>!!s.aprs[rxKey()],channelList=()=>zones[main().zone][1];
let page='home',idx=0,stack=[],scene='',scope,game,scan,record,part=0,person=1,callStart=0,assignment='P1',seq=0,kiss=[],shipCount=0,nextShip=Infinity,angle=0,lastPanel='',toaster,hashTimer,hold,backlight=now(),muted=false,oldGame=false;
function toast(str,time=1750){clearTimeout(toaster);$('toast').textContent=str;$('toast').hidden=!str;if(str)toaster=setTimeout(()=>$('toast').hidden=true,time)}
function home(){if(page==='call')stockEvent('end');if(page=='scope'&&ais())nextShip=now()+2000;page='home';stack=[];idx=0;scene=''}
function open(k,n=0){if(stack.length>=18)return toast('请先返回上一级');stack.push([page,idx]);page=k;idx=n}
function back(){if(page==='call')stockEvent('end');if(stack.length)[page,idx]=stack.pop();else home()}
function zoneSet(z,i=zones[z][1][0]){Object.assign(main(),{zone:z,ch:i,vfo:false});onTune()}
function onTune(){rememberTune();save()}
function vfo(f){main().vfo=true;main().f=+fmt(f);onTune()}
function tune(f){home();vfo(f);scene=ais()?'ais':''}
function step(dir){let r=main(),l=channelList();if(r.vfo){let [lo,hi]=r.f<200?[131,178]:r.f<300?[200,286]:[393,572];vfo(Math.max(lo,Math.min(hi,r.f+.0125*dir)))}else zoneSet(r.zone,l[wrap(l.indexOf(r.ch)+dir,l.length)])}
function side(){if(!dual())return toast('当前为单守候');s.side=1-s.side;onTune()}
function vm(){let r=main();if(!r.vfo)vfo(freq());else{r.vfo=false;onTune()}}
function toggleTnc(){if(ais()&&!s.tnc)return toast('请先离开 AIS 频点');s.tnc=!s.tnc;if(page=='menu')idx=menuRows().length-1;save();toast(s.tnc?'TNC 已开 · 单守候 FM':'TNC 已关 · 已恢复',1150)}
/*VESSELS*/
function startScope(){home();page='scope';scene='scope';scope=makeScope(freq(),s.speed);nextShip=Infinity}
function startGame(){home();page='game';scene='snake';game=makeSnake();game.reset(now());oldGame=false}
/*SCANNING*/
function call(i=1){home();person=i;callStart=now();page='call';stockEvent('call');s.calls.unshift(i);s.calls.length=Math.min(s.calls.length,10);save()}
/*APRS*/
/*PACKETS*/
/*STOCK*/
/*CONTROL*/
const labels={...extras,...stockLabels,...scanLabels,...packetLabels,tracking:'动态船位',menu:'主菜单',zone:'分区',channels:'信道',groups:'通话组',contacts:'联系人',history:'呼叫记录',settings:'设置',radio:'电台设置',bind:'按键功能',fn:'分配功能',bright:'屏幕亮度',delay:'背光时间',sq:'静噪等级',aprs:'APRS',inbox:'模拟接收记录',scanmenu:'扫描',person:'联系人详情',record:'报文详情',call:'组呼接收',home:'待机',scope:'瀑布频谱',game:'贪吃蛇',scan:'高速扫描'};
const item=(name,run,val='',ico='')=>({name,run,val,ico}),go=(name,k,ico='',n=0)=>({...item(name,()=>open(k,n),'›',ico),key:k}),sw=(name,key)=>item(name,()=>s[key]=!s[key],s[key]);

const choose=(a,v,key)=>a.map((x,i)=>item(String(x),()=>{s[key]=v[i];back()},s[key]===v[i]?'✓':''));
function rows(){
 if(page==='tracking')return watchShips.map(m=>item(m.named?m.name:m.number,()=>{record=m;part=3;open('record')},m.spd));
 const added=scanRows()||stockRows()||packetRows();if(added)return added;
 if(page==='gpsmenu')return [...aprsRows(),go('卫星状态','satellites')];
 if(page==='aismenu')return [...aprsRows(),go('动态船位','tracking'),...(ais()?[item('离开 AIS',leaveShips)]:[])];
 switch(page){
 case 'menu':return menuRows();

 case 'channels':return channelList().map(i=>item(channels[i][0],()=>{zoneSet(main().zone,i);home()},fmt(channels[i][1])));
 case 'zone':return zones.map(([n,l],i)=>item(n,()=>{zoneSet(i);home()},l.length+' 个信道'));
 case 'contacts':case 'history':return (page=='contacts'?contacts.map((_,i)=>i):s.calls).map(i=>item(contacts[i],()=>{person=i;open('person')},String(4600001+i)));
 case 'groups':return groups.map(([n,id],i)=>item(n,()=>{s.tg=i;home();toast('已选择 TG '+id)},'TG '+id));
 case 'settings':return [go('电台设置','radio'),go('信道设置','chanset'),go('屏幕亮度','bright','',levels.indexOf(s.brightness)),go('背光时间','delay','',s.delay),sw('提示音','sound'),go('蓝牙','btmenu'),go('GPS 定位','gpsmenu'),go('设备信息','device'),item('双守候',()=>{if(s.tnc||ais())toast('TNC / AIS 期间暂停');else s.dual=!s.dual},dual())];
 case 'radio':return [go('按键功能','bind'),go('静噪等级','sq','',s.sq),item('信道 / VFO',vm,main().vfo?'VFO':'CH'),item('功率',()=>s.hi=!s.hi,s.hi?'高':'低')];
 case 'bind':return fnKeys.flatMap(k=>[k,k+'L'].map(a=>item(k+(a==k?' 短按':' 长按'),()=>{assignment=a;open('fn',s.bindings[a]||0)},fnNames[s.bindings[a]||0])));
 case 'fn':return fnNames.map((n,i)=>item(n,()=>{s.bindings[assignment]=i;back();toast('已分配 '+n)},s.bindings[assignment]==i||(!i&&!s.bindings[assignment])?'✓':''));
 case 'bright':return choose(levels.map(n=>n+'%'),levels,'brightness');
 case 'delay':return choose(delays,[0,1,2,3,4],'delay');
 case 'sq':return choose(Array.from({length:10},(_,i)=>'等级 '+i),Array.from({length:10},(_,i)=>i),'sq');


 default:return aprsRows()
 }}
function applyKey(a){
 if(page!='home')return toast('请先返回待机');
 let f=s.bindings[a]||0;
 if(!f)toast('此按键未分配');
 if(f==1)startScan();if(f==2)side();if(f==3)vm();if(f==4)s.hi=!s.hi;if(f==5)startScope();if(f==6)open('sq',s.sq);
 const target={7:'gpsinfo',9:'aprs',10:'inbox',11:'zone',12:'groups',13:'btmenu',14:'recorder',15:'sms',18:'aismenu',19:'device',20:'moni',21:'roam',22:'scanmenu',23:'satellites',24:'packet',25:'history'}[f];
 if(f===8)s.gps=!s.gps;
 if(f===16){if(s.tnc||ais())toast('当前模式暂停双守候');else s.dual=!s.dual}
 if(f===17)lockKey();
 if(target){if([20,21].includes(f)&&mode()!=='DMR')return toast('请先切换到数字信道');open(target,f===11?main().zone:f===12?s.tg:f===22?1:0)}
}
let audioCtx;
function beep(){if(!s.sound||!navigator.userActivation?.hasBeenActive)return;try{audioCtx??=new AudioContext();let osc=audioCtx.createOscillator(),gain=audioCtx.createGain(),t=audioCtx.currentTime;osc.frequency.value=1140;gain.gain.setValueAtTime(.018,t);gain.gain.exponentialRampToValueAtTime(.00001,t+.045);osc.connect(gain).connect(audioCtx.destination);osc.start();osc.stop(t+.05)}catch{}}
function press(k){
 const ev=ui.ui_event_for(keyID[k]||0,flags(),k==='#L'?5050:0,page==='home');
 if(locked||txActive)return toast(locked?'键盘已锁 · 按 L 或解锁':'请先松开 PTT');
 if($('box').open)return;
 if(page!=='game'&&k!=='cw'&&k!=='ccw')beep();
 const t=now();backlight=t;toast('');
 if(k=='cw'||k=='ccw'){angle+=k=='cw'?24:-24;$('dial').style.transform='rotate('+angle+'deg)'}
 const d=ev===1?-1:ev===2?1:0;
 if(page=='game'){if(k=='exit')home();else game.key(k,t)}
 else if(page=='scope'){let r=scope.key(k.toLowerCase(),t);s.speed=scope.speed;if(k=='exit'||r?.exit){home();if(r?.tune)vfo(r.tune);else onTune()}}
 else if(page=='scan'){if(k=='exit'||k=='menu'||s.bindings[k]==1)stopScan();else if(d){scan.hold=false;scan.until=0;scan.tick=0}}
 else if(k=='exit'){if(page=='home')open('groups',s.tg);else back()}
 else if(page=='home'){
   if(k=='menu')open('menu');else if(ev===7)open('zone',main().zone);else if(ev===6)startGame();else if(d)step(d);else applyKey(k)
 }else if(page=='packet'){if(k=='menu')back()}else if(page=='record'){if(d)part=wrap(part+d,recordPages());else if(k=='menu'){if(['ships','inbox','dinbox','tracking'].includes(stack.at(-1)?.[0]))back();else{route('aprs',2);open('inbox')}}}
 else if(page=='call'){if(k=='menu'){home();open('history')}}
 else if(page=='person'){if(d)person=wrap(person+d,contacts.length);if(k=='menu')back()}
 else{let list=rows();if(list?.length){if(d)idx=ui.ui_next(idx,list.length,ev);else if(k=='menu')list[idx].run()}else if(k=='menu')back()}
 save();refresh()
}
const mint='#55edce',bg='#071118',mid='#0e1e29',line='#25404c',white='#f5fbff',sub='#aac5d5',ink='#031d23',red='#ff8879';
function rect(x,y,w,h,c,r=0){ctx.fillStyle=c;if(r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}else ctx.fillRect(x,y,w,h)}
function text(str,x,y,size=12,color=white,align='left',max=160,weight=500){
 ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';ctx.font=weight+' '+size+'px Bahnschrift,"HarmonyOS Sans SC","Microsoft YaHei",sans-serif';ctx.fillText(str,x,y+.5,max)
}
const glyphs={aprs:'M6 12Q1 7 1 5a5 5 0 0 1 10 0Q11 7 6 12ZM5 5h2',ship:'M1 7l5-2 6 2-2 4H3ZM3 6V3h7v3M6 3V0',wave:'M0 6h2l1-4 2 9 3-10 2 8 1-3h2',menu:'M1 1h4v4H1z M8 1h4v4H8z M1 8h4v4H1z M8 8h4v4H8z',channel:'M1 12V9m3 3V6m3 6V3m3 9V0',zone:'M1 2h4l2 2h5v7H1z M1 6h11',group:'M0 2h2m2 0h8M0 6h2m2 0h8M0 10h2m2 0h8',person:'M10 4a3 3 0 1 1-6 0 3 3 0 1 1 6 0M2 12v-1q0-3 5-3t5 3v1Z',clock:'M12 6.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 1 1 11 0M6 3v4l3 1',gps:'M11 6.5a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0M6.5 0v4m0 5v4M0 6.5h4m5 0h4',scan:'M1 5V1h4m3 0h4v4m0 3v4H8m-3 0H1V8M0 6.5h13',set:'M0 2h13M0 6h13M0 10h13M4 0v4m5 0v4m-6 0v4',tnc:'M6 12V5M4 3l2-2 2 2M6 10L1 6V4m5 4 5-3V3'};
function icon(k,x,y,c=mint){ctx.save();ctx.translate(x+.5,y+.5);ctx.strokeStyle=c;ctx.lineWidth=k=='channel'?2:1.35;ctx.stroke(new Path2D(glyphs[k]||glyphs.menu));ctx.restore()}
function header(name,badge='',ic='menu'){rect(0,0,160,22,mid);rect(0,22,160,1,line);icon(ic,6,4);text(name,24,11,13,white,'left',badge?88:130,650);text(badge,153,11,11,mint,'right',42)}
function footer(l='选择',r='返回'){rect(0,108,160,20,'#020609');rect(0,108,160,1,line);text(l,7,118,13,mint);text(r,153,118,13,white,'right')}
function offset(n){return ui.ui_first(idx,n)}
function listDraw(a){
 const n=a.length;idx=n?wrap(idx,n):0;let start=offset(n);
 header(page=='options'?picker.name:labels[page],n?pad(idx+1)+' / '+pad(n):'00',{gpsmenu:'gps',gpsinfo:'gps',aismenu:'ship',ships:'ship',settings:'set',aprs:'aprs',analog:'aprs',digital:'aprs',beacon:'gps',channels:'channel',zone:'zone',groups:'group',contacts:'person',history:'clock',scanmenu:'scan',inbox:'group'}[page]);
 if(!n)text(page==='tracking'?'暂无船位':'暂无记录',80,64,13,sub,'center');
 for(let j=0;j<4&&j+start<n;j++){
 let {name,val,ico}=a[j+start],y=34+j*21,active=idx===j+start,col=active?ink:white,c2=active?'#144942':sub;
 if(active)rect(3,y-10,150,20,mint,3);
 if(ico)icon(ico,9,y-7,active?ink:mint);
 let x=ico?28:10,right=148,max=typeof val=='boolean'?104:val==='›'||val==='✓'?111:page=='channels'?63:page=='bind'?62:val?68:136;
 text(name,x,y,13,col,'left',max,active?650:500);
 if(typeof val=='boolean'){rect(122,y-5,24,10,val?(active?ink:mint):'#526b7b',5);rect(val?137:124,y-3,7,6,val&&!active?ink:white,3)}
 else if(val)text(val,right,y,val==='›'?19:12,c2,'right',right-x-max-2,val==='›'?700:500)
 }
 if(n>4){rect(156,25,2,80,line);let h=Math.floor(320/n);rect(156,25+Math.round((80-h)*start/(n-4)),2,h,mint)}
 footer(page=='menu'&&idx<menuRows().length-1?'进入':['contacts','history','inbox'].includes(page)?'详情':'选择')
}
function status(){for(let i=0;i<4;i++)rect(7+3*i,11-(3+i*2),2,3+i*2,white);text(s.hi?'H':'L',24,7,10);if(s.gps)text('GPS',36,7,10,mint);text(ais()?'AIS':s.tnc?'TNC':s.bt?(s.btLink?'BT+':'BT'):'',59,7,10,ais()||s.tnc?red:sub);text(new Date().toTimeString().slice(0,5),108,7,10,sub,'right');text('82%',132,7,10,white,'right');rect(137,3,16,8,sub,1);rect(138,4,14,6,bg);rect(139,5,11,4,mint);rect(154,5,2,4,sub)}
function drawHome(){
 status();let r=main(),m=mode();rect(6,17,17,14,mint,2);text('AB'[s.side],14,24,12,ink,'center',16,700);
 text(m+'  |  '+(m=='DMR'?digitalBadge():ais()?'AIS RX':s.tnc?'KISS':aprs()?'APRS':channelOffset()>0?'RPT +':channelOffset()<0?'RPT -':'DIR'),30,24,11,white,'left',77);
 text(r.vfo?'VFO':'CH '+String(r.ch+1).padStart(3,'0'),154,24,11,mint,'right');
 text(fmt(freq()),6,48,31,white,'left',148,620);
 text(ais()?'AIS  ·  '+(freq()>162?'CH 88B':'CH 87B'):s.tnc?'USB KISS  ·  1200':r.vfo?'VFO  '+('AB'[s.side]):chan()[0],7,70,13,mint,'left',m=='DMR'?85:147);
 if(m=='DMR')text('TG '+groups[s.tg][1],153,70,11,sub,'right',60);
 rect(0,81,160,27,mid);rect(0,81,160,1,line);
 if(dual()){text('BA'[s.side],8,95,13,sub);text(fmt(freq(other())),29,95,19,sub);text(mode(other()),153,95,12,sub,'right')}
 else if(ais()){text('AIS  接收中',7,95,13,mint);text(shipCount>=2?'已确认':'等待报文',153,95,11,sub,'right')}
 else if(s.tnc){text('KISS RX',7,95,12,mint);text(aprs()?'APRS ON':'APRS OFF',153,95,12,sub,'right')}
 else{text('TX',7,95,12,sub);text(fmt(freq()+channelOffset()),31,95,18,sub);text('MHz',153,95,11,sub,'right')}
 footer('菜单','列表')
}
function info(lines){lines.forEach(([k,v],i)=>{let y=34+21*i;text(k,7,y,12,sub,'left',55);text(v,153,y,12,i==0?mint:white,'right',91,600)})}
function display(t=now()){
 ctx.save();rect(0,0,160,128,bg);let a=rows();
 if(txActive)txScreen(t);else if(a)listDraw(a);
 else if(page=='home')drawHome();else if(page=='packet')beaconScreen();
 else if(page=='scope')scope.draw(ctx,t);
 else if(page=='game')game.draw(ctx,t);
 else if(page=='record')drawReceived();
else if(page=='person'){header('联系人详情','','person');text(contacts[person],80,48,24,white,'center');text('ID  '+(4600001+person),80,75,16,mint,'center');text('DMR  ·  私人呼叫',80,96,11,sub,'center');footer('列表')}
 else if(page=='call'){
 let sec=Math.floor((t-callStart)/1000);header('组呼接收',pad(Math.floor(sec/60))+':'+pad(sec%60),'channel');text(contacts[person],80,45,26,white,'center');text('TG  '+groups[s.tg][1],80,69,15,mint,'center');text('RX',7,94,12,mint);for(let j=0;j<12;j++)rect(29+6*j,99-4-j,4,4+j,j<8+2*Math.sin(t/550)?mint:line);text((-83+Math.round(3*Math.sin(t/550)))+' dBm',154,94,11,sub,'right');footer('记录')
 }else if(page=='scan'){
 header(scan.hold?'载波停留':'高速扫描',scan.vfo?'VFO':outside()?'跨区':'CH','scan');text(fmt(scanFreq()),80,46,27,white,'center',147,620);text(scan.vfo?'VFO  /  '+scan.r.step+' kHz':channels[scanCh()][0],80,70,13,mint,'center');let n=scan.vfo?24:scan.list.length;for(let j=0;j<n;j++)rect(7+j*146/n,88,Math.floor(146/n)-1,9,(scan.vfo?scan.ct%24:scan.pos)==j?mint:line);footer('停扫','停止')
 }
 if(locked){rect(0,108,160,20,mid);text('键盘已锁',80,118,12,mint,'center')}
 ctx.restore();lcd.style.filter='brightness('+(muted?.34:.52+.006*s.brightness)+')';lcd.setAttribute('aria-label',txActive?'模拟发射':labels[page]+(a?.length?' · '+a[idx].name:''));
}

/*MIRROR*/
function panel(){
 mirror();
 let title=labels[page],tag='操作提示',hint='',actions=[],stream='';
 const act=(label,cb)=>actions.push([label,cb]),key=(label,k)=>act(label,()=>press(k)),menu=()=>key('进入菜单','menu'),exit=()=>key('返回','exit'),toHome=()=>act('回到待机',()=>{home();scene=''}),rx=()=>act('模拟收到报文',()=>receive()),tnc=()=>act(s.tnc?'关闭 TNC':'开启 TNC',toggleTnc),tuner=()=>act('输入频率',frequencyBox);
 const stockView=stockHint()||packetHint();
 if(txActive){title='PTT · 本地模拟';tag=fmt(txMHz)+' MHz';hint='松开 PTT 结束。本次操作仅产生模拟事件。'}
 else if(stockView){({title,tag,hint,stream=''}=stockView);key('确认','menu');exit();toHome()}
 else if(page=='tracking'){title='动态船位';tag=watchShips.length+' / 16';hint='保留最近 16 艘船舶。打开详情查看相对航迹。AIS 1 和 AIS 2 分别提供一艘虚拟船。';exit()}
 else if(page=='scope'){
 title='瀑布频谱';tag='×'+scope.speed+'　/　'+(scope.finest?'最细一级':'缩放 '+scope.level);
 hint='旋钮移动光标，↑ 加速，↓ 减速。P2 每次放大 8 倍，最细一级再按一次调到光标频率。P1 缩小，全频段下按 P1 退出。'+(ais()?'此时 AIS 暂停解码。':'');
 key(scope.finest?'P2 调谐':'P2 放大','P2');key(scope.level?'P1 缩小':'P1 退出','P1');key('移向左','ccw');key('移向右','cw');exit()
 }else if(page=='game'){
 title=game.over?'游戏结束':'贪吃蛇';tag='最高分  '+Math.max(s.high,game.score);
 hint='待机时长按 # 超过 5 秒进入。按蛇的前进方向，旋钮逆时针或 ↑ 左转，顺时针或 ↓ 右转。吃到珊瑚色食物加分，避开边缘和身体。';
 if(game.over)key('再玩一次','menu');else{key('向左转','up');key('向右转','down')}exit()
 }else if(page=='scan'){
 tag=scan.vfo?'VFO 扫描':scene=='stay'?'停扫保留信道':'记忆信道扫描';
 hint=scan.vfo?'按设置的范围和步进进行扫描。停止后保留当前频率。':'按菜单或返回停止扫描。目标在当前分区时保留该信道，跨区则回到起始信道「'+channels[scan.base][0]+'」。可用下方两个场景对比。';
 stream=scanInfo();act('立即停扫',stopScan);if(!scan.vfo){act('同区停留',()=>startScan(true));act('跨区停留',()=>startScan(true,true))}
 act(scan.hold?'继续扫描':'模拟载波',()=>{scan.hold=!scan.hold;scan.until=0;scan.tick=now()+130});
 act(scan.vfo?'信道扫描':'VFO 扫描',()=>{vm();startScan()})
 }else if(['aprs','beacon','analog','packet','gpsinfo','gpsmenu','digital','reception','aismenu'].includes(page)){
 const edit=()=>act('编辑写频参数',()=>configBox()),view=()=>act('信标预览',()=>open('packet'));
 if(page=='aismenu'){
  tag='仅接收';hint='选择 AIS 1 或 AIS 2 开始监听。调至这两个频点也会自动进入 AIS，双守候暂停。船舶记录同步到 APRS 的模拟接收记录。';
  act('监听 161.975',()=>{zoneSet(4,7);home()});act('监听 162.025',()=>{zoneSet(4,8);home()});act('船舶记录',()=>open('ships'))
 }else if(page=='gpsinfo'||page=='gpsmenu'){
  tag=s.gps?'已定位 · 模拟':'GPS 已关闭';hint='GPS 信息显示本机定位。保存后，到 APRS → 信标位置选择固定位置，即可在 GPS 关闭时预览固定信标。';
  act('保存为固定位置',copyFix);act('设置模拟定位',()=>configBox('gpsLat'));act('信标位置',()=>open('beacon'));
  if(s.gps)stream=coordPair(gpsPoint()).join('   ')
 }else if(page=='reception'||page=='chanset'){
  tag=mode()+' · '+fmt(freq());hint='APRS 接收按信道保存。呼号名单按接收来源匹配，启用过滤也会影响船舶。位置报告控制接收显示，与本机的信标上报分开。';
  act('切换至 APRS 信道',()=>zoneSet(0,6));rx();act('异常校验样例',()=>receive(false,false,false))
 }else if(page=='digital'){
  tag='DMR';hint='上报信道为 8 个示例配置槽。数字 APRS 使用 DMR 时隙，不使用模拟中继路径。';act('模拟收到数字报文',sampleDigital);view()
 }else{
  title=page=='aprs'?'APRS 设置':labels[page];tag=(s.beacon?'固定位置':'GPS')+' · '+(s.upload?uploadNames[s.upload]:'上报关闭');
  hint=page=='beacon'?'选择 GPS 或固定位置。选中固定纬度或经度可打开 CPS 模拟编辑器。保存当前定位只更新坐标，不改变信标来源。':page=='packet'?'根据当前配置生成的离线预览。关闭上报也能查看草稿。':'信标位置选择 GPS 或固定坐标。中继路径只影响模拟 APRS。标有 CPS 的参数在写频编辑器中修改。';
  if(page=='aprs'){act('编辑坐标和路径',()=>configBox('fixedLat'));act('上报记录',()=>open('txlog'))}else edit();
  if(page!='packet')view();if(page=='analog')act('接收设置',()=>open('reception'));
  stream=previewPacket();
  if(page==='aprs'||page==='packet')stream+='\n'+(s.upload?uploadNames[s.upload]+' · 计时 '+periods[s.period]+' · PTT '+(s.upload===1?ptts[s.ptt]:s.dptt?'松开时':'关闭'):'上报已关闭 · 仅预览草稿')
 }
 exit()
 }else if(page=='record'||['ships','inbox','dinbox','tracking'].includes(page)){
 let ship=page=='record'?record.ship:page=='ships',digital=page=='record'?record.digital:page=='dinbox';title=ship?'AIS 船舶记录':digital?'数字 APRS':'APRS 接收';tag=page=='record'?'详情 '+(part+1)+' / '+recordPages():'共 '+rows().length+' 条';
 hint=(ship?'船舶按 MMSI 后六位存入模拟 APRS 收件箱。':'打开一条记录可查看位置和接收信息。')+'按 ↑ ↓ 翻页。距离和方位根据模拟 GPS 定位计算。';
 if(page=='record'){key('下一页','down');key('收件箱','menu');stream=record.ship?record.number+'  ·  '+record.lat+'  '+record.lon:record.raw||''}
 if(ship)act('选择 AIS 频点',()=>route('aismenu'));else if(digital)act('模拟收到数字报文',sampleDigital);else if(!ais()){act('切换至 APRS 信道',()=>zoneSet(0,6));rx()}toHome()
 }else if(page=='menu'&&idx==menuRows().length-1||s.tnc&&page=='home'&&!ais()){
 title='USB KISS TNC';tag=s.tnc?'TNC 已开启':'TNC 已关闭';
 hint='主菜单最后一项按确认切换。开启后主信道转 FM，双守候暂停，关闭后恢复。UV II 接收需开启 APRS Receive。写频前请关闭 TNC。';
 tnc();act('帧监视',()=>open('tncMonitor'));if(s.tnc){act(aprs()?'关闭 APRS 接收':'开启 APRS 接收',()=>s.aprs[rxKey()]=!aprs());act('接收示例帧',()=>receive(false,true));stream=kiss.join('\n')||'KISS RX　·　等待示例帧'}toHome()
 }else if(page=='home'&&ais()){
 title='AIS 船舶接收';tag='单守候 · 仅接收';
 hint='调至 161.975 或 162.025 MHz 自动监听。模拟收到两次位置报告后显示船舶资料，调离后恢复原守候模式。频谱开启时暂停 AIS。';
 act('AIS 1',()=>zoneSet(4,7));act('AIS 2',()=>zoneSet(4,8));act('船舶记录',()=>open('ships'));act('动态船位',()=>open('tracking'));act('离开 AIS',leaveShips)
 }else if(page=='home'){
 title=(dual()?'双守候':'单守候')+'待机';tag=zones[main().zone][0]+' · '+('AB'[s.side])+' 主';
 hint='按「菜单」浏览列表，转动旋钮换信道。模拟器预设 PF1 扫描、PF2 切换主副、PF3 切换 VFO、P1 打开频谱。可在设置里重新分配。';
 if(fnKeys.some((k,i)=>s.bindings[k]!==[1,2,3,5,4][i]))hint='转动旋钮换信道，按菜单浏览列表。当前短按分配为 '+fnKeys.map(k=>k+' '+fnNames[s.bindings[k]||0]).join('、')+'。';
 menu();tuner();if(aprs()&&mode()=='FM')rx();else act('模拟组呼',()=>call());act(dual()?'切到单守候':'切到双守候',()=>s.dual=!s.dual)

 }else if(page=='call'){tag='DMR · TG '+groups[s.tg][1];hint='模拟一条通话组来电，信号条和通话时长实时变化。进入呼叫记录查看联系人。';key('呼叫记录','menu');exit()}
 else if(['bind','radio','fn','settings'].includes(page)){
 title='功能键与设置';tag=labels[page];hint='设置 → 电台设置 → 按键功能，选择短按或长按，分配 Predicting 即可从待机启动频谱。自定义设置仅保存在本机浏览器。';
 if(page!='bind'&&page!='fn')act('按键功能',()=>open('bind'));key('确认','menu');exit();toHome()
 }else{
 tag=scene=='knob'?'旋钮菜单':'列表操作';
 hint='顺时针向下，逆时针向上。可用鼠标滚轮、拖动旋钮或键盘 ← → 操作。点击屏幕中的条目移动高亮，再点一次确认。';
 key('确认','menu');exit();if(page=='menu'){act('APRS 设置',()=>route('aprs'));act('跳至 TNC',()=>idx=menuRows().length-1);act('按键分配',()=>open('bind'))}else toHome()
 }
 let id=[page,scene,title,tag,hint,stream,...actions.map(a=>a[0])].join('|');
 if(id!==lastPanel){
 lastPanel=id;$('title').textContent=title;$('where').textContent=tag;$('hint').textContent=hint;
 $('actions').replaceChildren(...actions.map(([name,f])=>{let b=document.createElement('button');b.textContent=name;b.onclick=()=>{backlight=now();f();save();refresh()};return b}));
 $('stream').textContent=stream;$('stream').hidden=!stream;

 }
 const f=txActive?txMHz:page=='scan'?scanFreq():page=='scope'?scope.freq:freq();
 $('readout').innerHTML='<strong>'+fmt(f)+' MHz</strong><span>'+(ais()?(page=='scope'?'AIS 暂停':'AIS RX'):s.tnc?'USB KISS':mode()+'　·　'+(main().vfo?'VFO':'CH '+pad(main().ch+1)))+'</span><span>'+(dual()?'双守候':'单守候')+'</span>';
}
function refresh(){
 if(page=='home')scene=ais()?'ais':s.tnc?'tnc':'';
 if(page=='menu'&&idx==menuRows().length-1)scene='tnc';
 else if(page=='menu'&&scene=='tnc')scene='';
 if(page=='aprs'||page=='inbox')scene=ais()?'ais':'aprs';
 if(page=='record')scene=record.ship?'ais':'aprs';

 muted=false;display();panel();
 for(let k of fnKeys){let b=document.querySelector('[data-k="'+k+'"]');b.title=k+' 短按 '+fnNames[s.bindings[k]||0]+' / 长按 '+fnNames[s.bindings[k+'L']||0]}
}
let prev=0;
function frame(t){
 if(!document.hidden&&!$('box').open&&t-prev>40){
 let change=false;
 if(page==='scan')scanTick(t);
 if(packetTick(t))change=true;
 if(stockTick(t))change=true;
 if(!txActive&&['home','record','tracking','ships','inbox'].includes(page)&&ais()&&t>=nextShip){listenShip();change=true}
 if(page=='game'&&game.expired){home();change=true}
 if(page=='game'&&game.over!=oldGame){oldGame=game.over;s.high=Math.max(s.high,game.score);save();change=true}
 let dim=!txActive&&s.delay!==4&&t-backlight>[5,10,15,30][s.delay]*1000&&page!=='scope'&&page!=='game'&&page!=='call'&&page!=='scan';
 if(dim!=muted){muted=dim;change=true}
 if(txActive||change||['game','scope','scan','call'].includes(page)||Math.floor(prev/1000)!=Math.floor(t/1000))display(t);
 if(change||page=='scan'||page=='scope')panel();
 prev=t
 }
 requestAnimationFrame(frame)
}
function modal(html){let b=$('box');b.innerHTML=html;b.showModal();b.querySelectorAll('[data-close]').forEach(e=>e.onclick=()=>b.close());return b}
function frequencyBox(){showKeyboard()}
$('help').onclick=()=>modal('<h3>操作说明</h3><p>右侧与手台共用同一套菜单。APRS → 信标位置可选 GPS 或固定位置，中继路径打开 CPS 写频参数。AIS 和瀑布频谱是 Modern 增加的直达入口，实机也可通过调频和绑定 Predicting 进入相应功能。</p><p><kbd>空格</kbd>　按住模拟 PTT，松开结束<br><kbd>L</kbd>　锁键或解锁<br><kbd>F</kbd>　数字频率键盘<br><kbd>↑ ↓</kbd>　移动列表、调瀑布速度或转向<br><kbd>← →</kbd>　逆时针、顺时针转动旋钮<br><kbd>Enter / Esc</kbd>　菜单确认、返回<br><kbd>1 / 2 / 3</kbd>　PF1、PF2、PF3<br><kbd>4 / 5</kbd>　P1、P2<br><kbd>#</kbd>　短按分区，待机长按超过 5 秒进入游戏<br><kbd>F</kbd>　待机时输入频率</p><p>按住功能键约 0.7 秒触发长按。信道、接收记录和设置保存在本机浏览器。重置只清除本模拟器的数据。</p><p>Modern 界面为交互设计。射频、AIS 报告时间、信号、扫描速度及 USB 帧均为模拟，未复刻所有原厂菜单。</p><button data-close>知道了</button>');
$('reset').onclick=()=>{let b=modal('<h3>重置模拟器？</h3><p>恢复示例信道和默认按键，清空本地报文与游戏记录。手台不受影响。</p><div class="buttons"><button data-close>取消</button><button id="confirm">确认重置</button></div>');$('confirm').onclick=()=>{s=initial();seq=0;kiss=[];scene='';nextShip=Infinity;home();bootExtensions();save();b.close();refresh();toast('模拟器已重置')}};
$('box').onclose=()=>{backlight=now()};$('mobile').onclick=()=>$('panel').scrollIntoView();

function begin(k,b){
 backlight=now();if(hold)return;
 b?.classList.add('pressed');hold={k,b,done:false};
 if(k=='#'||fnKeys.includes(k)){
 if(k=='#'&&page=='home')toast('持续按住 5 秒进入贪吃蛇',5000);
 hashTimer=setTimeout(()=>{if(hold?.k===k){hold.done=true;press(k+'L')}},k=='#'?5050:700)
 }else{hold.done=true;press(k)}
}
function end(cancel=false){
 clearTimeout(hashTimer);if(!hold)return;
 let {k,b,done}=hold;hold=undefined;b?.classList.remove('pressed');if(!cancel&&!done)press(k)
}
for(let b of document.querySelectorAll('[data-k]')){
 b.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();b.setPointerCapture(e.pointerId);begin(b.dataset.k,b)};
 b.onpointerup=()=>end();b.onpointercancel=()=>end(true);b.oncontextmenu=e=>e.preventDefault();b.onclick=e=>{if(e.detail===0)press(b.dataset.k)}
}
const keyMap={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'ccw',ArrowRight:'cw',Enter:'menu',Escape:'exit',1:'PF1',2:'PF2',3:'PF3',4:'P1',5:'P2','#':'#'};
addEventListener('keydown',e=>{
 if($('box').open||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.key.toLowerCase()=='f'&&page=='home'&&!e.repeat)return frequencyBox();
 let k=keyMap[e.key];if(!k)return;e.preventDefault();
 if(e.repeat){if(['cw','ccw','up','down'].includes(k))press(k);return}
 begin(k,document.querySelector('[data-k="'+k+'"]'))
});
addEventListener('keyup',e=>{if(hold&&(hold.k===keyMap[e.key]||hold.k=='#'&&e.code=='Digit3'))end()});
addEventListener('blur',()=>end(true));
$('radio').addEventListener('wheel',e=>{if(Math.abs(e.deltaY)>0){e.preventDefault();press(e.deltaY>0?'cw':'ccw')}},{passive:false});
let drag;
$('dial').onpointerdown=e=>{e.preventDefault();$('dial').setPointerCapture(e.pointerId);drag=e.clientX-e.clientY};
$('dial').onpointermove=e=>{if(drag==null)return;let n=e.clientX-e.clientY;if(Math.abs(n-drag)>8){press(n>drag?'cw':'ccw');drag=n}};
$('dial').onpointerup=$('dial').onpointercancel=()=>drag=null;
lcd.onclick=e=>{if(locked||txActive)return;
 let r=lcd.getBoundingClientRect(),x=(e.clientX-r.left)*160/r.width,y=(e.clientY-r.top)*128/r.height;backlight=now();
 if(page=='game')return press(x<80?'up':'down');
 if(page=='scope')return press(x<80?'ccw':'cw');
 if(y>=108)return press(x<80?'menu':'exit');
 if(page=='home'){if(y>=81&&dual())pressSide();else frequencyBox();return}
 if(page=='record')return press(x<80?'up':'down');
 let a=rows();if(y<23)return press('exit');if(!a?.length)return;let n=offset(a.length)+Math.floor((y-23)/21);if(n>=a.length)return;
 if(n===idx)press('menu');else{idx=n;refresh()}
};
function pressSide(){side();refresh()}
bootExtensions();onTune();refresh();requestAnimationFrame(frame)
})();
