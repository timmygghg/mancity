// 首頁地圖。頁碼對照全站目錄的順序，地點與照片在 places.js。
const $=s=>document.querySelector(s);
const mobile=()=>innerWidth<=740;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const m=L.map('map',{zoomControl:false,minZoom:9,maxZoom:18,zoomSnap:.25,attributionControl:true}).setView([53.481,-2.24],12);
m.attributionControl.setPrefix(false);
const articles=Array.from(document.querySelectorAll('.catalog a'));
const groups=Array.from(document.querySelectorAll('nav button'));
let layer,street=false,category=0,selected=0,visible=[],markers=[],currentPage=2;
const feature=[0,1,2,3,5,6,16];
function mapStyle(){
  if(layer)m.removeLayer(layer);
  $('#theme').setAttribute('aria-pressed',String(street));
  $('#theme').title=street?'切換到衛星圖':'切換到街道圖';
  const url=street?'https://tile.openstreetmap.org/{z}/{x}/{y}.png':'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  const attribution=street?'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>':'Imagery © Esri · Maxar · Earthstar Geographics · GIS User Community';
  layer=L.tileLayer(url,{attribution,keepBuffer:2});
  let errors=0;
  $('#offline').hidden=true;
  layer.on('loading',()=>errors=0);
  layer.on('tileerror',()=>{if(++errors>=4)$('#offline').hidden=false});
  layer.on('load',()=>{$('#offline').hidden=errors<4});
  layer.addTo(m);
}
function smallHeight(){return innerHeight<490}
function measure(){
  const panel=$('.panel');
  document.documentElement.style.setProperty('--card-height',panel.offsetHeight+'px');
}
function area(){
  const stacked=mobile()&&!smallHeight();
  const w=innerWidth,h=innerHeight;
  const shut=document.body.classList.contains('closed');
  const left=stacked?42:(shut?75:Math.min(w*.48,$('.panel').getBoundingClientRect().right+56));
  const right=stacked?42:Math.min(w*.15,134);
  const top=mobile()?Math.min(170,h*.39):Math.min(146,h*.31);
  const bottom=stacked?Math.min(h*.47,shut?116:$('.panel').offsetHeight+137):Math.min(115,h*.19);
  return {left,right,top,bottom};
}
function overview(){
  m.stop();measure();
  const {left,right,top,bottom}=area();
  const bounds=L.latLngBounds(visible.map(i=>places[i].xy));
  m.fitBounds(bounds,{paddingTopLeft:[left,top],paddingBottomRight:[right,bottom],animate:false,maxZoom:14});
  tidy();
}
function tidy(){
  // 地標相距太近時，優先保留已選地點的名稱。
  const points=markers.map(({i,marker})=>({i,p:m.latLngToContainerPoint(marker.getLatLng()),pin:marker.getElement().firstChild}));
  // 只讓擠在一起的圖示錯開。放大地圖後就能回到精確位置。
  const original=points.map(item=>item.p);
  for(let pass=0;pass<8;pass++){
    points.forEach((a,j)=>{
      for(let k=0;k<j;k++){
        const b=points[k],distance=a.p.distanceTo(b.p);
        if(distance>=49)continue;
        const dir=distance?a.p.subtract(b.p).divideBy(distance):L.point(1,0);
        const shift=dir.multiplyBy((49-distance)/2);
        a.p=a.p.add(shift);
        b.p=b.p.subtract(shift);
      }
    });
  }
  points.forEach(({pin,p},j)=>{
    const delta=p.subtract(original[j]).round();
    pin.style.left=delta.x+'px';
    pin.style.top=delta.y+'px';
  });
  const boxes=points.map(({p})=>L.bounds([p.x-22,p.y-22],[p.x+22,p.y+22]));
  const blocked=['.controls','header','.panel'].map(s=>$(s)).filter(el=>getComputedStyle(el).visibility!=='hidden').map(el=>el.getBoundingClientRect());
  blocked.forEach(r=>boxes.push(L.bounds([r.left,r.top],[r.right,r.bottom])));
  points.sort((a,b)=>Number(b.i===selected)-Number(a.i===selected));
  for(const {i,p,pin} of points){
    const w=(pin.lastElementChild.offsetWidth||90)/2+5;
    const candidate=dy=>L.bounds([p.x-w,p.y+dy],[p.x+w,p.y+dy+30]);
    const free=b=>b.min.x>0&&b.max.x<innerWidth&&b.min.y>8&&b.max.y<innerHeight-14&&!boxes.some(x=>x.intersects(b));
    let up=!free(candidate(26))&&free(candidate(-56)),box=candidate(up?-56:26);
    let hide=!free(box)&&i!==selected;
    pin.classList.toggle('above',up);pin.classList.toggle('compact',hide);
    if(!hide)boxes.push(box);
  }
}
function choose(i,move=true,page=places[i].articles[0]){
  const dest=places[i];selected=i;currentPage=page;
  document.body.classList.remove('closed');
  markers.forEach(({i:j,marker})=>{
    let el=marker.getElement();el.firstChild.classList.toggle('activepin',i===j);
    el.setAttribute('aria-pressed',String(i===j));
    marker.setZIndexOffset(i===j?1000:0);
  });
  $('#pic').src=dest.img;$('#pic').alt=dest.alt;
  $('#en').textContent=dest.en;$('#name').textContent=dest.name;
  $('#lead').textContent=dest.line;
  $('#num').textContent=[visible.indexOf(i)+1,visible.length].map(x=>String(x).padStart(2,'0')).join(' / ');
  $('#go span').textContent=page===2?'進入 3D 球場':(page!==dest.articles[0]?'回到文章':'閱讀文章');
  $('#go').href=articles[page-1].getAttribute('href');
  $('#go').title=articles[page-1].textContent;
  measure();
  if(!reduced){
    $('.copy').animate([{opacity:.35,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:340});
    $('#pic').animate([{opacity:.65,transform:'scale(1.055)'},{opacity:1,transform:'none'}],{duration:480});
  }
  if(move){
    m.stop();const {left,right,top,bottom}=area();
    const z=Math.max(14,Math.min(17,m.getZoom()));
    const p=m.project(dest.xy,z).subtract([(left-right)/2,(top-bottom)/2]);
    const center=m.unproject(p,z);
    if(reduced)m.setView(center,z,{animate:false});
    else m.flyTo(center,z,{duration:.84});
  }
  tidy();
}
function filter(c,start,article){
  category=c;m.stop();
  groups.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===c)));
  $('#lens').style.translate=(100*c)+'%';
  markers.forEach(({marker})=>marker.remove());
  visible=c?places.map((d,i)=>d.cat===c?i:-1).filter(i=>i>=0):feature;
  markers=visible.map(i=>{
    const d=places[i],club=crests[i];
    const symbol=club?'<img alt="'+club[0]+'" src="'+club[1]+'">':groups[d.cat].querySelector('svg').outerHTML;
    const color=['','#047ae7','#087b69','#7548b5','#b74921'][d.cat];
    const icon=L.divIcon({className:'spot',iconSize:[42,42],html:'<div class="pin'+(club?' club':'')+'" style="--c:'+color+'">'+symbol+'<span>'+d.name+'</span></div>'});
    const title=club?club[0]+' · '+d.name:d.name;
    const marker=L.marker(d.xy,{title,icon}).addTo(m);
    marker.getElement().setAttribute('aria-label',title);
    marker.on('click',()=>choose(i));
    return {i,marker};
  });
  choose(start??visible[0],false,article);
  overview();
  if(start!==undefined)choose(start,true,article);
}
function step(direction){choose(visible[(visible.indexOf(selected)+direction+visible.length)%visible.length])}
$('#prev').onclick=()=>step(-1);$('#next').onclick=()=>step(1);
$('#plus').onclick=()=>m.zoomIn();$('#minus').onclick=()=>m.zoomOut();
$('#theme').onclick=()=>{street=!street;mapStyle()};
$('#fit').onclick=overview;
$('#close').onclick=()=>{document.body.classList.add('closed');$('#fold').focus();tidy()};
$('#fold').onclick=()=>choose(selected,true,currentPage);
$('#browse').onclick=()=>$('#guide').showModal();
$('#related').onclick=()=>{
  const d=places[selected];$('#near h2').textContent=d.name;
  const area=$('#chapters');area.replaceChildren();
  for(const n of d.articles){
    const item=articles[n-1].cloneNode(true);
    item.append($('#go svg').cloneNode(true));area.append(item)
  }
  $('#near').showModal();
};
for(const dlg of document.querySelectorAll('dialog')){
  dlg.querySelector('button').onclick=()=>dlg.close();
  dlg.onclick=e=>{if(e.target===dlg){let box=dlg.getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dlg.close()}};
}
groups.forEach((button,i)=>button.onclick=()=>filter(i));
if(!reduced)document.querySelectorAll('.glass').forEach(el=>el.onpointermove=e=>{
 const r=el.getBoundingClientRect();el.style.setProperty('--x',e.clientX-r.left+'px');el.style.setProperty('--y',e.clientY-r.top+'px')
});
m.on('zoomend moveend',tidy);
let resize;
window.addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(()=>{m.invalidateSize();overview()},160)});
function start(){
  const page=Number(location.hash.slice(2)),i=pageLocations[page-1];
  if(i===undefined)filter(0);
  else filter(places[i].cat,i,page)
}
window.addEventListener('hashchange',start);
mapStyle();start();
