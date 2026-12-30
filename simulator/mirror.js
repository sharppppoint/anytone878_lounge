const navTips={sms:'收件箱与草稿',roam:'站点与切换',moni:'时隙与色码',btmenu:'设备与配对',recorder:'录制与回放',channels:'切换当前信道',zone:'选择信道分区',groups:'选择 DMR 通话组',contacts:'呼号与 DMR ID',history:'来电与通话详情',aprs:'信标、路径与收件箱',gpsmenu:'坐标与定位信息',aismenu:'监听频点与船舶记录',scanmenu:'高速扫描与停扫保留',scope:'动态频谱与调谐',settings:'电台与信道参数',tnc:'USB KISS'};
const navIcons={
 sms:'M3 4h18v13H9l-6 4zM7 9h10M7 13h5',roam:'M12 6v14M8 20h8M8 4a5 5 0 0 0 0 8m8-8a5 5 0 0 1 0 8M5 1a9 9 0 0 0 0 14M19 1a9 9 0 0 1 0 14',
 moni:'M3 16v-5a9 9 0 0 1 18 0v5M3 12h4v8H3zM21 12h-4v8h4z',btmenu:'M6 6l12 12-6 4V2l6 4L6 18',recorder:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 channels:'M4 20v-3m5 3v-8m5 8V7m5 13V3',zone:'M3 5h7l2 3h9v12H3z M3 11h18',groups:'M3 5h2M9 5h12M3 12h2M9 12h12M3 19h2M9 19h12',
 contacts:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 21v-3a7 5 0 0 1 14 0v3Z',history:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
 gpsmenu:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v6m0 10v6M1 12h6m10 0h6M12 12h.2',
 aprs:'M12 21C10 18 5 13 5 9a7 7 0 1 1 14 0c0 4-5 9-7 12Z M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 scope:'M2 12h3l2-7 4 14 3-16 3 13 2-6 1 2h2 M3 22h18',
 scanmenu:'M3 8V4h4m10 0h4v4M3 16v4h4m10 0h4v-4M2 12h20M6 9h12m-12 6h12',
 settings:'M3 5h18M3 12h18M3 19h18M9 2v6m8 1v6M6 16v6',
 aismenu:'M3 13l9-3 9 3-3 6m-12 0-3-6m3-1V6h12v6M12 6V2m0 8v6M2 21q2 1 5-1 2 2 5 0 3 2 5 0 3 2 5 1',
 tnc:'M12 18V3m-3 3 3-4 3 4M12 15l-6-4V8m6 5 6-4V6M14 20a2 2 0 1 1-4 0 2 2 0 1 1 4 0M4 7h4M16 5h4'
};
let lastNav='';
function mirror(){
 let root=page==='home'||page==='menu',list=root?menuRows():rows(),section=$('navlist');
 let title=root?'主菜单':page=='options'?picker.name:labels[page],isLog=['inbox','ships','dinbox'].includes(page);
 if(!list){list=menuRows();title='主菜单';root=true}
 let stamp=JSON.stringify([page,title,idx,list.map(r=>[r.name,r.val]),s.tnc,record?.name]);
 if(stamp===lastNav)return;lastNav=stamp;
 $('navtitle').textContent=title;$('navback').hidden=root;$('navhome').hidden=root;$('version').hidden=!root;
 section.replaceChildren();section.classList.toggle('subnav',!root);
 if(!list.length){let p=document.createElement('p');p.className='empty';p.textContent=page=='ships'||page=='tracking'?'暂无船舶记录。选择 AIS 1 或 AIS 2 后等待两次位置报告。':page==='inbox'||page==='dinbox'?'暂无接收记录。收到报文后会显示在这里。':'当前列表为空。';section.append(p)}
 list.forEach((r,i)=>{
  let btn=document.createElement('button'),name=document.createElement('b'),span=document.createElement('small'),group=document.createElement('div');
  name.textContent=r.name;btn.title=r.name+' '+String(r.val??'');btn.dataset.entry=r.key||r.name;btn.setAttribute('aria-pressed',String(idx===i&&(!root||page==='menu')));
  let val=typeof r.val==='boolean'?(r.val?'开启':'关闭'):String(r.val);
  if(root){
   btn.innerHTML='<svg viewBox="0 0 24 24"><path d="'+navIcons[r.key]+'"/></svg>';span.textContent=navTips[r.key]+(r.key==='tnc'?' · '+val:'');
   group.append(name,span);btn.append(group)
  }else{
   span.textContent=val||'›';btn.append(name,span);if(val==='✓'||val==='开启')span.className='enabled'
  }
  btn.onclick=()=>{
   toast('');backlight=now();
   if(root&&page!=='menu'){if(page=='scan')stopScan();home();open('menu',i)}
   idx=i;press('menu');
   if(innerWidth<=790&&!$('box').open&&!rows())$('radio').scrollIntoView({block:'start'})
  };
  section.append(btn)
 });
 if(!root && section.children[idx]){let target=section.children[idx],box=section.getBoundingClientRect(),p=target.getBoundingClientRect();if(p.bottom>box.bottom)section.scrollTop+=p.bottom-box.bottom;if(p.top<box.top)section.scrollTop-=box.top-p.top}
}
$('navback').onclick=()=>press('exit');$('navhome').onclick=()=>{home();open('menu');refresh()};
