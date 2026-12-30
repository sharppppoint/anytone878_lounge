// Synthetic vessels are local fixtures. No GPS, RF, or device access.
let lastOrdinary, watchShips, shipEpoch=0;
function initShips(){
 watchShips=[];shipEpoch=now();
 lastOrdinary=s.beforeAIS||{side:s.side,r:{zone:0,ch:0,vfo:false,f:438.5}};
}
function rememberTune(){
 if(!ais()){lastOrdinary={side:s.side,r:{...main()}};s.beforeAIS=lastOrdinary}
 shipCount=0;nextShip=ais()?now()+2100:Infinity
}
function leaveShips(){
 const old=lastOrdinary;home();s.side=old.side;Object.assign(main(),old.r);
 if(ais())zoneSet(0,0);else onTune();toast('已恢复 '+fmt(freq()))
}
function trackShip(){
 const east=freq()>162,serial=east?'000000002':'000000001',name=east?'DEMO EAST':'DEMO WEST';
 let old=watchShips.find(x=>x.number===serial);
 const angle=east?127:68,kn=east?9.8:12.4,minute=(now()-shipEpoch)/60000,dist=kn*minute/60;
 let lat=(east?38.945:38.969)+Math.cos(angle*Math.PI/180)*dist/60;
 let lon=(east?117.826:117.770)+Math.sin(angle*Math.PI/180)*dist/(60*Math.cos(lat*Math.PI/180));
 const t=now(),track=old?.track||[],named=!!old?.named||shipCount>=3;
 track.push([lat,lon]);if(track.length>24)track.shift();
 const m={ship:true,number:serial,name:named?name:'待收船名',named,stamp:new Date().toTimeString().slice(0,5),f:fmt(freq()),lat:Pos.format(lat,true),lon:Pos.format(lon,false),course:angle+'°',spd:kn+' kn',track,lastLog:old?.lastLog??-Infinity};
 const announce=!old||(!old.named&&named),log=announce||t-m.lastLog>=600000;
 if(!packetAllowed(m,true)){if(announce)toast('船舶报告已被过滤');return}
 watchShips=[m,...watchShips.filter(q=>q.number!==serial)].slice(0,16);
 if(log){
  m.lastLog=t;s.inbox.unshift({...m,track:track.slice()});s.inbox.length=Math.min(40,s.inbox.length);save()
 }
 if(page==='record'&&record?.ship&&record.number===serial)record=m;
 if(announce&&page==='home'){record=m;part=0;open('record')}
 else if(announce)toast('船舶更新 · '+(named?name:serial))
}
function listenShip(){
 shipCount++;if(shipCount===1){toast('首次收到位置报告 · 等待确认');nextShip=now()+2100;return}
 trackShip();nextShip=now()+ (shipCount===2?6500:5200)
}
function receive(ship=false,auto=false,valid=true){
 if(ship){if(!ais()||page=='scope')return toast('请先调至 AIS 频点');shipCount=3;trackShip();return}
 if(ais()||!aprs()||mode()!='FM')return toast(ais()?'AIS 期间暂停 APRS':!aprs()?'请先开启 APRS 接收':'请先选择模拟信道');
 const i=seq++%3,name=['N0DEMO-9','N0TEST-7','N0RADIO-5'][i],stamp=new Date().toTimeString().slice(0,5),path=['WIDE1-1*,WIDE2-1','WIDE2-1*',''][i];
 let lat=[39.90433,39.955,39.864][i],lon=[116.39183,116.302,116.467][i];
 const raw=name+'>APRS'+(path?','+path:'')+':!'+Pos.aprs(lat,true)+'/'+Pos.aprs(lon,false)+'>094/019';
 const m={name,stamp,ship:false,f:fmt(freq()),lat:Pos.format(lat,true),lon:Pos.format(lon,false),course:'094°',spd:'35 km/h',path,raw,valid};
 if(s.tnc&&valid){kiss.unshift(stamp+'  RX  '+raw);kiss.length=Math.min(3,kiss.length);packetKissRX(m)}
 if(!packetAllowed(m,valid))return toast(valid?'报文已被过滤':'样例报文校验未通过');
 s.inbox.unshift(m);s.inbox.length=Math.min(s.inbox.length,40);save();record=m;part=0;
 if((page=='home'&&!s.tnc)||!auto){if(page!='record')open('record')}else toast('收到 '+m.name);
}
function shipPlot(m){
 const track=watchShips.find(v=>v.number===m.number)?.track||m.track||[];
 const [dist,brg]=bearingInfo(m);
 for(let i=0;i<2;i++){ctx.beginPath();ctx.arc(44,66,15+i*14,0,Math.PI*2);ctx.strokeStyle=line;ctx.stroke()}
 rect(44,36,1,61,line);rect(14,66,61,1,line);text('N',44,30,9,mint,'center');
 if(s.gps&&brg!=='—'){let a=parseInt(brg)*Math.PI/180;ctx.strokeStyle=mint;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(44,66);ctx.lineTo(44+Math.sin(a)*24,66-Math.cos(a)*24);ctx.stroke();rect(42,64,5,5,mint,2)}
 text(brg,119,36,15,mint,'center');text(dist,119,54,12,white,'center',74);text('相对航迹',118,71,10,sub,'center');
 if(track.length){let end=track.at(-1);track.forEach(([lat,lon],i)=>{let x=Math.round(137+(lon-end[1])*3500),y=Math.round(87-(lat-end[0])*3500);if(x>78&&x<155&&y>75&&y<105)rect(x,y,3,3,i===track.length-1?mint:sub)})}
}
function drawReceived(){
 const m=record,[dist,bearing]=bearingInfo(m);
 header(m.ship?'AIS 船舶':m.digital?'数字 APRS':'APRS 报文',part+1+' / '+recordPages(),'gps');
 if(part===3&&m.ship)shipPlot(m);
 else if(part===3){const lines=(m.raw||'无原始报文').match(/.{1,23}/g);lines.slice(0,4).forEach((v,i)=>text(v,6,34+i*20,11,i?white:mint,'left',148))}
 else info(part===0?[[m.ship?'船名':'呼号',m.name],m.ship?['MMSI',m.number]:['接收时间',m.stamp],['航向',m.course],['速度',m.spd]]:part===1?[['纬度',m.lat],['经度',m.lon],['距离',dist],['方位',bearing]]:m.ship||m.digital?[['类型',m.ship?'AIS POS':'DMR POS'],['接收频率',m.f],['时间',m.stamp],['来源',m.ship?'AIS RX':'DMR']]:[['接收路径',m.path===undefined?'未知':m.path||'直通'],['接收频率',m.f],['时间',m.stamp],['校验',m.valid===undefined?'未知':m.valid?'通过':'异常']]);
 footer('列表')
}
function recordPages(){return record.digital?3:4}
