'use strict';
const R=Ranch, N=window.NativeWorld, $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const glyphs={
 logo:'M12 3 2 8l10 5 10-5z M3 12l9 5 9-5 M3 16l9 5 9-5',
 home:'M3 10 12 3l9 7v11h-7v-7h-4v7H3z',user:'M5 21v-2a7 5 0 0 1 14 0v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
 map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15 M15 6v15',
 ranch:'M2 12 6 6l6-3 6 3 4 6 M4 10v11h16V10 M9 21v-7h6v7 M11 9h2',
 lab:'M9 3h6 M10 3v6L4 18q-1 3 2 3h12q3 0 2-3l-6-9V3 M7 14h10',
 gear:'M4 6h7m4 0h5M4 12h2m4 0h10M4 18h10m4 0h2 M11 4v4m-5 2v4m8 2v4',
 back:'M19 12H5m7-7-7 7 7 7', right:'m9 6 6 6-6 6', close:'M6 6l12 12M6 18 18 6',
 undo:'M3 10h11a6 6 0 0 1 0 12h-2M9 4l-6 6 6 6', plus:'M5 12h14M12 5v14', minus:'M5 12h14',
 save:'M5 3h12l4 4v14H3V3h2 M7 3v6h9V3 M7 21v-7h10v7',
 pin:'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13 M12 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
 locate:'M12 2v4m0 12v4M2 12h4m12 0h4M12 5a7 7 0 1 0 0 14 7 7 0 1 0 0-14M12 11v2',
 folder:'M2 6V4h8l2 3h10v13H2V6z',copy:'M7 7h14v14H7z M3 16V3h13',
 refresh:'M20 6v5h-5M4 18v-5h5 M4 8a9 9 0 0 1 16 2M20 16a9 9 0 0 1-16-2',
 book:'M4 5q0-2 2-2h14v18H6q-2 0-2-2z M4 19q0-2 2-2h14M8 3v14',
 bag:'M4 7h16l1 14H3z M8 8V5a4 4 0 1 1 8 0v3 M9 13h6',
 check:'m4 12 5 5 11-11',checklist:'M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1',
 star:'m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
 clock:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l4 2',
 box:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5M12 12v10',
 arrow:'M4 12h16M14 6l6 6-6 6',target:'M3 20 10 4l4 7 7 3z',
 dots:'M5 12h.2M12 12h.2M19 12h.2',pic:'M3 3h18v18H3z M3 18l6-6 3 3 3-4 6 7 M8 7h1v1H8z',
 trash:'M3 6h18 M5 6l1 15h12l1-15 M9 6V3h6v3 M10 10v7m4-7v7',
 shield:'M12 2l9 4v6q-1 7-9 10Q4 19 3 12V6z M8 12l3 3 5-6'
};
const ico=id=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+glyphs[id]+'"/></svg>';
const btn=(a,t,c='',id='',attrs='')=>'<button data-a="'+a+'" data-id="'+esc(id)+'" class="'+c+'" '+attrs+'>'+t+'</button>';
const ib=(a,g,title,id='')=>btn(a,ico(g),'icon',id,'aria-label="'+esc(title)+'"');
const big=(a,t,g,id='')=>btn(a,ico(g)+t,'primary full',id);
const card=x=>'<section class="card stack">'+x+'</section>';
const stack=x=>'<div class="stack">'+x+'</div>';
const log=x=>'<div class="log">'+(x||'<div class="empty">Ничего не найдено</div>')+'</div>';
const split=(x,y)=>'<div class="split">'+x+y+'</div>';
const row=(x,y)=>'<div class="row">'+x+y+'</div>';
const grid=(x,n=2)=>'<div class="grid '+(n===3?'three':'')+'">'+x+'</div>';
const group=(name,action='')=>'<div class="split group"><h2>'+esc(name)+'</h2>'+action+'</div>';
const hint=t=>'<p>'+esc(t)+'</p>';
const warn=t=>'<div class="warn">'+esc(t)+'</div>';
const text=(name,sub='')=>'<span class="grow">'+esc(name)+(sub?'<small>'+esc(sub)+'</small>':'')+'</span>';
const line=(a,t,sub='',g='',id='',extra='',cls='')=>btn(a,(g?'<span class="pad">'+ico(g)+'</span>':'')+text(t,sub)+(extra||ico('right')),'line '+cls,id);
const sw=(a,t,sub,on,id='')=>line(a,t,sub,'',id,'<span class="switch '+(on?'on':'')+'"></span>');
const chips=(a,list,v)=>'<div class="chips">'+list.map(([key,label])=>btn(a,esc(label),v===key?'selected':'',key)).join('')+'</div>';
const inp=(id,v='',name='',type='text',more='')=>'<label>'+esc(name)+'<input autocomplete="off" type="'+type+'" id="'+id+'" value="'+esc(v)+'" '+more+'></label>';
const num=(id,v,name)=>inp(id,v,name,'text','inputmode="decimal"');
const search=(id,ph)=>'<input type="search" autocomplete="off" id="'+id+'" placeholder="'+esc(ph)+'">';
const fmt=v=>Number(v).toLocaleString('ru-RU',{maximumFractionDigits:2});
const xyz=v=>v.map(n=>Number(n.toFixed(2))).join('  ·  ');
const getNum=id=>{let s=$(id).value.trim().replace(',','.');if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s))throw Error('Проверь введённое число');return Number(s)};
const itemName=id=>labels[id]||'ID '+id;
const imageCache={};
function pic(id){let path=images[id];if(!path)return ico('box');if(!(path in imageCache))imageCache[path]=N.icon(path);return imageCache[path]?'<img alt="" src="'+imageCache[path]+'">':ico('box')}
function get(k,d){try{let v=localStorage.getItem('sr2:'+k);return v==null?d:JSON.parse(v)}catch(e){return d}}
function put(k,v){try{localStorage.setItem('sr2:'+k,JSON.stringify(v))}catch(e){throw Error('Не хватает места для настроек. Удали прежнюю карту или лишние метки.')}}
let theme=get('theme','night'),accent=get('accent','#ff6b9d'),prefs=get('prefs',{advanced:false}),fav=get('favorites',[]),presets=get('presets',[]);
let w=null,session=null,changes={},history=[],redo=[],page='start',sub='main',busy=false,worlds=null,skipped=0,waitingExport=false;
let toastTimeout,modal='',pending=null,edit={},markList=[],cardPage=0;
const val=k=>R.value(w,changes,k),has=k=>!!(w&&w.fields[k]),dirty=()=>Object.keys(changes).length;
const worldKey=()=>w.uid+'|'+w.name;
const keyOf=name=>name+':'+worldKey();
const home=()=>markList.find(x=>x.home);
const locationNow=()=>({xyz:val('position').slice(),dir:val('facing').slice(),region:has('region')?val('region'):null});
function themeApply(){
 const r=document.documentElement;
 r.dataset.theme=theme;
 if(!/^#[a-f0-9]{6}$/i.test(accent))accent='#ff6b9d';
 let rgb=accent.slice(1).match(/../g).map(s=>parseInt(s,16)),light=theme==='light';
 const bright=rgb[0]*.299+rgb[1]*.587+rgb[2]*.114;
 const blend=(v,q)=>'rgb('+rgb.map(n=>Math.round(n*q+(1-q)*v)).join(',')+')';
 r.style.setProperty('--accent',accent);r.style.setProperty('--on',bright>150?'#101416':'#ffffff');
 r.style.setProperty('--accentText',light?(bright>120?blend(0,.5):accent):(bright<145?blend(255,.55):accent));
 r.style.setProperty('--soft',blend(light?255:12,light?.18:.16));
 N.ui('theme'+(light?'#f5f0e8':theme==='night'?'#111419':'#000000'));
}
function toast(t,ms=3700){clearTimeout(toastTimeout);$('toast').hidden=false;$('toast').textContent=t;toastTimeout=setTimeout(()=>$('toast').hidden=true,ms)}
function call(op,arg=''){const r=JSON.parse(N.call(op,String(arg)));if(!r.ok)throw Error(r.reason||'Не удалось выполнить действие');return r}
function fail(e){toast(e.message||String(e),5500)}
async function task(t,fn){
 if(busy)return;busy=true;document.body.classList.add('loading');$('wait').textContent=t;$('wait').hidden=false;
 try{await new Promise(r=>setTimeout(r,45));await fn()}catch(e){fail(e)}finally{busy=false;document.body.classList.remove('loading');$('wait').hidden=true}
}
function sheet(id,title,html,keep=false){
 $('toast').hidden=true;
 modal=id;$('shade').hidden=false;document.body.style.overflow='hidden';let s=$('sheet'),scroll=s.scrollTop;
 s.innerHTML='<div class="sheethead split"><h2>'+esc(title)+'</h2>'+ib('close','close','Закрыть')+'</div>'+html;
 s.scrollTop=keep?scroll:0;
}
function close(){modal='';$('shade').hidden=true;$('sheet').innerHTML='';document.body.style.overflow='';pending=null}
function ask(t,info,label,fn,destructive=false){
 sheet('ask',t,info+grid(btn('close','Отмена')+btn('yes',esc(label),destructive?'danger':'primary')));pending=fn
}
function editChanges(title,set,refresh=true){
 let next=Object.assign({},changes);
 for(const k in set){if(!has(k))throw Error('Параметр отсутствует в этом мире');let v=set[k];
  if(R.same(w.fields[k].value,v))delete next[k];else{w.fields[k].encode(v);next[k]=v}
 }
 if(!R.same(next,changes)){history.push({data:changes,title});if(history.length>60)history.shift();changes=next;redo=[]}
 if(refresh){close();render(true)}
}
function step(which){
 let src=which==='undo'?history:redo,dst=src===history?redo:history;if(!src.length)return;
 let last=src.pop();dst.push({data:changes,title:last.title});changes=last.data;close();render(true);toast((which==='undo'?'Отменено · ':'Повторено · ')+last.title)
}
function changePage(to,section='main'){close();page=to;sub=section;cardPage=0;render()}
function unload(){
 close();w=null;changes={};session=null;history=[];redo=[];markList=[];worlds=null;resetMap();call('drop');changePage('start');scan()
}
function leave(){
 if(dirty())ask('Закрыть мир?',hint('Несохранённые изменения пропадут. Сохранить их можно через кнопку вверху.'),'Закрыть',unload,true);else unload()
}
function openWorld(r){
 let model=R.read(R.un64(r.payload));call('accept',r.token);delete r.payload;session=r;w=model;changes={};redo=[];history=[];
 markList=get(keyOf('marks'),[]);resetMap();changePage('player');
 if(w.warnings.length)toast('Часть блоков недоступна. Подробности в настройках.',4800)
}
function scan(){
 if(page!=='start'||N.state()!==2||busy)return;
 task('Читаю список миров…',()=>{let r=call('scan');worlds=r.rows.slice().reverse().sort((a,b)=>Number(a.ready===false)-Number(b.ready===false));skipped=r.skipped;render(true)})
}
function titleRow(t,g=''){return '<div class="lead"><h1>'+esc(t)+'</h1>'+(g?hint(g):'')+'</div>'}
function fileIssue(row,error){
 sheet('fileIssue','Сведения о файле',card('<strong>'+esc(row?.source||'Мир')+'</strong>'+warn(error||'Не удалось распознать сохранение'))+
 hint('Можно попробовать проверенный классический редактор. Перед открытием создаётся резервная копия.')+
 (row?big('classicOpen','Классический редактор','book',row.id):'')+btn('close','Закрыть','full'))
}
function startView(){
 const state=N.state(),online=state===2;
 let rows=online&&worlds&&worlds.length?card(log(worlds.map(x=>line(x.ready===false?'fileIssue':'open',x.label||x.source,x.ready===false?'Не открыт · '+x.reason:x.source,x.ready===false?'folder':'ranch',x.id)).join(''))):'';
 return stack(titleRow('Мои миры','Сохрани игру и закрой её перед редактированием.')+
  split('<span class="status"><i class="dot"></i>'+['Shizuku не запущен','Нужно разрешение Shizuku','Shizuku подключён'][state]+'</span>',ib('scan','refresh','Обновить'))+
  (online?rows||card(hint(worlds?'Сохранений не найдено. Можно открыть копию вручную.':'Обнови список миров.')+btn('scan','Обновить список','full')):card('<h2>Подключение к игре</h2>'+hint(state===1?'Разреши SRML World доступ через Shizuku.':'Запусти Shizuku, затем нажми «Подключить». Копии из файлов доступны и без него.')+big('perm','Подключить','arrow')))+
  (online&&skipped?warn('Не распознано файлов — '+skipped+'. Нажми на проблемный файл для подробностей.'):'')+
  group('Работа с файлами')+card(log(line('file','Открыть файл','Изменения экспортируются в копию','folder')+
  line('copies','Резервные копии','Просмотр и восстановление','shield')+
  line('demo','Встроенный мир','Попробовать редактор на готовой копии','ranch')))+
  line('classic','Классический редактор','SRML Slimes, конвертер и старое меню','book'))
}
function render(keep=false){
 let y=scrollY,homePage=!w&&page==='start',tabs=[['player','user','Игрок'],['map','map','Карта'],['ranch','ranch','Ранчо'],['lab','lab','Наука'],['opts','gear','Ещё']];
 let hd=$('head');
 hd.innerHTML=(homePage?'<span class="logo">'+ico('logo')+'</span>':ib('back','back','Назад'))+
 '<div class="grow">'+(w?esc(w.name||'Мир'):'SRML World')+'<small>'+(w?esc(session.source):'Версия 0.2.1')+'</small></div>'+
 (w?(history.length?ib('undo','undo','Отменить правку'):'')+btn('review',ico('save')+(dirty()?' '+dirty():' Сохранить'),dirty()?'primary':'tone','','aria-label="Сохранить"'):homePage?ib('opts','gear','Настройки'):'');
 $('nav').hidden=!w;$('nav').innerHTML=w?tabs.map(([id,g,t])=>btn('page',ico(g)+t,page===id?'current':'',id)).join(''):'';
 const fun={start:startView,player:playerView,opts:optionsView,map:mapView,ranch:ranchView,lab:labView};
 $('main').innerHTML=fun[page]();window.scrollTo(0,keep?y:0);
 if(page==='map')bindMap();
 if(page==='opts')bindPalette();
 if($('objectSearch'))setupObjects();
 if($('collectionSearch'))filterCollection();
 if($('labSearch'))filterLab()
}
function copies(){
 if(N.state()!==2)return toast('Для доступа к резервным копиям подключи Shizuku');
 task('Загружаю копии…',()=>{let rows=call('copies').rows;
 sheet('copies','Резервные копии',hint('При восстановлении текущая версия тоже сохраняется.')+
 (rows.length?log(rows.map(r=>'<div class="line">'+text(r.name)+btn('copy','Открыть','mini',r.id)+ib('restore','undo','Восстановить',r.id)+'</div>').join('')):hint('Копий пока нет. Они создаются автоматически перед записью.')))})
}
let hue=0,saturation=0,brightness=1;
function syncHSV(){
 let [r,g,b]=accent.slice(1).match(/../g).map(t=>parseInt(t,16)/255);
 let m=Math.max(r,g,b),delta=m-Math.min(r,g,b);
 brightness=m;saturation=m?delta/m:0;
 if(delta)hue=((m===r?(g-b)/delta:m===g?2+(b-r)/delta:4+(r-g)/delta)*60+360)%360;
}
function paintHSV(){
 let pad=$('tonePad');if(!pad)return;
 pad.style.backgroundColor='hsl('+hue+',100%,50%)';
 $('hue').value=hue;
 $('cursor').style.left=(100*saturation)+'%';$('cursor').style.top=(100-100*brightness)+'%';
}
function useHSV(){
 const channel=k=>{let t=(k+hue/60)%6;return Math.round(255*brightness*(1-saturation*Math.max(0,Math.min(t,4-t,1)))).toString(16).padStart(2,'0')};
 setAccent('#'+[5,3,1].map(channel).join(''),true)
}
function bindPalette(){
 let pad=$('tonePad');if(!pad)return;
 syncHSV();paintHSV();
 const pick=e=>{
  let rect=pad.getBoundingClientRect();
  saturation=Math.min(1,Math.max(0,(e.clientX-rect.left)/rect.width));
  brightness=1-Math.min(1,Math.max(0,(e.clientY-rect.top)/rect.height));
  useHSV()
 };
 pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);pick(e)};
 pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))pick(e)};
 $('hue').oninput=e=>{hue=Number(e.target.value);useHSV()}
}
function palette(){
 let rgb=accent.slice(1).match(/../g).map(s=>parseInt(s,16));
 return '<div class="palette stack"><div class="split"><label class="grow">Полная палитра<input type="color" id="colorPicker" value="'+accent+'"></label><div class="colorSample" id="colorSample" style="background:'+accent+'"></div></div>'+
 '<div id="tonePad" aria-label="Насыщенность и яркость"><span id="cursor"></span></div><label>Оттенок<input type="range" min="0" max="360" id="hue"></label>'+
 ['Красный','Зелёный','Синий'].map((name,i)=>'<label class="rgbLabel"><span>'+name+' <b id="rgbValue'+i+'">'+rgb[i]+'</b></span><input id="rgb'+i+'" type="range" min="0" max="255" value="'+rgb[i]+'" aria-label="'+name+'"></label>').join('')+
 row(inp('hex',accent,'HEX','text','maxlength="7" autocapitalize="off" aria-label="HEX"'),btn('setHex','Применить','tone'))+'</div>'
}
function setAccent(value,fromPad=false){
 let v=value.trim();if(!v.startsWith('#'))v='#'+v;
 if(!/^#[a-f0-9]{6}$/i.test(v))throw Error('Нужны шесть цифр HEX, например #0099FF');
 accent=v.toLowerCase();put('accent',accent);themeApply();
 if($('colorPicker')){
  if(!fromPad)syncHSV();paintHSV();
  $('colorPicker').value=accent;$('hex').value=accent;$('colorSample').style.background=accent;
  accent.slice(1).match(/../g).forEach((s,i)=>{$('rgb'+i).value=parseInt(s,16);$('rgbValue'+i).textContent=parseInt(s,16)});
  document.querySelectorAll('.swatch').forEach(el=>{let on=el.dataset.id===accent;el.classList.toggle('picked',on);el.innerHTML=on?ico('check'):''})
 }
}
function optionsView(){
 let swatches=['#ff6b9d','#87e8b3','#fa80ae','#8ab7ff','#b59aff','#ffd179','#ff856a'];
 return stack(titleRow('Настройки')+card('<h2>Оформление</h2>'+
 grid([['oled','AMOLED'],['night','Тёмная'],['light','Светлая']].map(([id,t])=>btn('theme',t,'mini '+(theme===id?'selected':''),id)).join(''),3)+
 '<h3>Цвет акцента</h3><div class="wrap swatches">'+swatches.map(s=>btn('color',s===accent?ico('check'):'','swatch '+(s===accent?'picked':''),s,'style="background:'+s+';color:#121212" aria-label="'+s+'"')).join('')+'</div>'+
 palette())+
 card(sw('expert','Экспериментальные правки','Статусы, время, объекты и ручные координаты',prefs.advanced)+
 hint('Состояние объектов может зависеть от других данных игры. Сначала проверь результаты на копии.'))+
 (w?card(log(line('review','Список изменений','Изменено полей — '+dirty(),'checklist')+line('history','История и отмена','Последние действия и запись в игру','clock')+line('export','Экспортировать копию','Выбрать файл в памяти телефона','folder')+line('leave','Закрыть мир','Вернуться к списку','back')))+
 card('<h3>Данные мира</h3>'+hint('Версия '+w.version+' · регион '+(has('region')?val('region'):'?')+' · карты '+(w.maps||[]).join(', '))+hint(w.plots.length+' участков · '+w.actors.length+' объектов · '+w.market.length+' плортов на рынке')+w.warnings.map(warn).join('')):'')+
 card(log(line('classic','Классическое меню','Прежний редактор и конвертер','book')+line('about','О приложении','SRML World 0.2.1','logo'))))
}


const props={cash:'Ньюбаксы',hp:'Здоровье',energy:'Энергия',rad:'Радиация',keys:'Ключи',zee:'Уровень 7Zee',time:'Игровое время',position:'Позиция игрока',facing:'Поворот',region:'Регион',plans:'Чертежи',skills:'Улучшения',refinery:'НПЗ',gadgets:'Гаджеты'};
const skillNames=['Здоровье I','Здоровье II','Здоровье III','Энергия I','Энергия II','Энергия III','Вместимость I','Вместимость II','Вместимость III','Реактивный ранец','Экономия энергии','Импульс','Сапоги I','Бак для воды','Вместимость IV','Здоровье IV','Сапоги II'];
Object.assign(skillNames,{100:'Взломщик капсул I',101:'Взломщик капсул II',102:'Взломщик капсул III'});
const chains=[[0,1,2,15],[3,4,5],[6,7,8,14],[12,16],[100,101,102]];
const packKeys=()=>[0,1,2,3,4].map(n=>'slot'+n).filter(has);
const slotTitle=k=>k==='slot4'?'Бак для воды':k.startsWith('slot')?'Слот '+(+k.slice(4)+1):'Хранилище';
function slotButton(k){
 const [id,n]=val(k);
 return btn('slot',(id?pic(id):ico('plus'))+esc(id?itemName(id):slotTitle(k))+'<small>'+(id?'× '+fmt(n):'Пусто')+'</small>','item '+(id?'':'placeholder'),k)
}
function playerView(){
 return stack(titleRow('Персонаж',has('time')?'Прошло '+fmt(val('time')/3600)+' ч игрового времени':'')+
 grid(['cash','keys','hp','energy','rad','zee'].filter(has).map(k=>btn('number','<span class="tileLabel">'+(['cash','hp','energy','keys'].includes(k)?pic(k):ico('gear'))+'<small>'+props[k]+'</small></span><b>'+fmt(val(k))+'</b>','tile',k)).join(''))+
 group('Вакпак',btn('presets',ico('star')+' Наборы','tone mini'))+
 grid(packKeys().map(slotButton).join(''))+
 (has('slot4')&&!val('skills').includes(13)?hint('Для пятого слота понадобится улучшение «Бак для воды».'):'')+
 card(log(line('skills','Улучшения',val('skills').length+' в сохранении','gear')+
 line('home',home()?'Домой':'Отметить дом',home()?xyz(home().xyz):'Запомнить текущее место','home')+
 line('page','Перейти к карте',xyz(val('position')),'map','map'))))
}
function numberSheet(k,title=props[k],max,suggest){
 let top=max??({cash:999999999,keys:999,hp:999999,energy:999999,rad:1000,zee:28,time:8640000000}[k]||9999);
 edit={k,title,top};
 let steps=suggest||({cash:[10000,50000,100000,1000000],keys:[0,5,10,99],hp:[100,250,350,999999],energy:[100,250,999999],rad:[0,10,50],zee:[1,10,20,28]}[k]||[]);
 sheet('number',title,(k==='time'?warn('Секунды с начала мира. Изменится сводка, но таймеры событий и урожая останутся прежними.'):k==='zee'?warn('Меняется счётчик прогресса. Награды могут выдаваться игрой отдельно.'):'')+
 num('amount',val(k),'Значение до '+fmt(top))+chips('amount',steps.map(x=>[x,fmt(x)]),null)+big('setNumber','Применить','check'))
}
function skillsSheet(keep=false){
 sheet('skills','Улучшения',hint('При включении уровня добавляются предыдущие. Отключение снимает и следующие уровни.')+
 btn('maxSkills','Добавить все улучшения','tone')+log(R.skills.map(n=>sw('skill',skillNames[n],'ID '+n,val('skills').includes(n),n)).join('')),keep)
}
function toggleSkill(n){
 const curr=val('skills'),on=curr.includes(n),chain=chains.find(c=>c.includes(n))||[n];
 const selected=on?curr.filter(x=>!chain.slice(chain.indexOf(n)).includes(x)):[...new Set(curr.concat(chain.slice(0,chain.indexOf(n)+1)))];
 editChanges(skillNames[n],{skills:selected},false);render(true);skillsSheet(true)
}
const groups={fav:['Избранное',[]],slime:['Слаймы',R.slimes],food:['Еда',R.food],plort:['Плорты',R.plorts],raw:['Ресурсы',R.raw],other:['Другое',R.other],water:['Вода',[48,113]]};
function slotSheet(k){
 let [id,n]=val(k),slot=w.plots.flatMap(p=>p.slots).find(s=>s.key===k),typ=slot?slot.typ:k==='slot4'?'water':'pack';
 let cats=['water','food','plort'].includes(typ)?[typ]:['slime','food','plort','raw','other'];
 let tab=cats.find(x=>groups[x][1].includes(id))||cats[0];
 edit={k,id,cats,tab,typ};
 sheet('slot',slotTitle(k),search('itemSearch','Поиск по названию или ID')+'<div id="types"></div><div class="inner" id="items"></div>'+
 '<div class="split" id="pick"></div>'+row(num('amount',n||1,'Количество'),'<div class="wrap">'+[1,10,50,100].map(x=>btn('amount',x,'mini',x)).join('')+'</div>')+
 grid(btn('empty','Очистить','danger')+btn('useItem','Применить','primary')));
 filterItems()
}
function includesText(str,q){return String(str).toLowerCase().replace(/ё/g,'е').includes(q.trim().toLowerCase().replace(/ё/g,'е'))}
function filterItems(){
 let {cats,tab,id}=edit,q=$('itemSearch').value.trim(),list=cats.flatMap(x=>groups[x][1]);
 let visible=q?list.filter(x=>includesText(itemName(x)+' '+x,q)):tab==='fav'?list.filter(x=>fav.includes(x)):groups[tab][1];
 let prev=$('types').firstChild?.scrollLeft||0;
 $('types').innerHTML=chips('cat',['fav',...cats].map(x=>[x,groups[x][0]]),q?'':tab);
 $('types').firstChild.scrollLeft=prev;
 $('items').innerHTML=visible.length?grid(visible.map(x=>btn('choose',pic(x)+esc(itemName(x)),'item '+(id===x?'chosen ':'')+(fav.includes(x)?'fav':''),x)).join(''),3):hint(tab==='fav'?'Выбери предмет и нажми звёздочку.':'Ничего не найдено');
 $('pick').innerHTML=text(id?itemName(id):'Выбери предмет',id?'ID '+id:'')+(id?btn('favorite',ico('star'),fav.includes(id)?'selected icon':'icon'):'')
}
function presetsSheet(){
 sheet('presets','Наборы вакпака',hint('Набор запоминает все основные слоты. Он доступен в других мирах на этом устройстве.')+big('savePreset','Запомнить текущий набор','plus')+
 log(presets.map((p,i)=>row(line('usePreset',p.title,Object.values(p.set).filter(v=>v[0]).map(v=>itemName(v[0])+' × '+v[1]).join(', ')||'Пустой набор','bag',i),ib('delPreset','trash','Удалить',i))).join('')))
}
function nameSheet(title,v,fn){
 sheet('name',title,inp('newName',v,'Название','text','maxlength="44"')+big('nameOK','Сохранить','check'));pending=fn
}
function needAdvanced(){if(!prefs.advanced)throw Error('Включи «Экспериментальные правки» в разделе «Ещё»')}
const expertHint=()=>prefs.advanced?warn('Экспериментальная правка. Проверь результат на копии.'):line('page','Открыть настройки','Включи экспериментальные правки для записи','gear','opts');
const titles={1:'Свободный участок',2:'Загон',3:'Курятник',4:'Огород',5:'Силос',6:'Пруд',7:'Инсинератор'};
const plotNames={1:'Высокие стены',2:'Музыкальная шкатулка',3:'Отсек I',4:'Отсек II',5:'Отсек III',6:'Питательная почва',7:'Разбрызгиватель',8:'Пугало',9:'Травяное покрытие',10:'Ускоритель',11:'Воздушная сетка',12:'Сборщик плортов',13:'Защита от солнца',14:'Автокормушка'};
const collections={plots:'Участки',doors:'Двери',pods:'Капсулы',gordos:'Гордо',actors:'Объекты',market:'Рынок'};
function plotTitle(p){return get(keyOf('plotName'+p.id),'')||titles[p.type]||'Участок · тип '+p.type}
function ranchView(){
 if(sub==='main')return stack(titleRow('Ранчо и мир')+card(log(Object.keys(collections).map((k,i)=>line('section',collections[k],w[k].length+' записей',['ranch','home','box','target','locate','bag'][i],k)).join('')))+
 (has('time')?card(line('time','Игровые часы',fmt(val('time'))+' сек.','clock')):'')+hint('Списки показывают объекты из файла. Отсутствующие записи не создаются.'));
 let title=titleRow(collections[sub]);
 if(sub==='actors')return stack(title+search('objectSearch','Название или ID объекта')+'<div id="objectList"></div>');
 if(sub==='market')return stack(title+hint('Здесь показано насыщение рынка. Оно влияет на будущие цены. Точные цены определяет игра.')+expertHint()+
 (prefs.advanced&&w.market.length?btn('marketReset','Сбросить насыщение','tone'):'')+card(log(w.market.map(id=>btn('price',pic(id)+text(itemName(id))+'<b>'+fmt(val('price'+id))+'</b>','line',id)).join(''))));
 return stack(title+(sub==='plots'?hint('Можно дать участкам свои названия. Они хранятся на этом телефоне.'):expertHint())+
 search('collectionSearch','Номер, название или ID')+'<div id="collType"></div><div id="collection"></div>')
}
let filterStatus='all';
function filterCollection(){
 let plots=sub==='plots',q=$('collectionSearch').value;
 let choices=plots?[['all','Все'],['used','Постройки'],['free','Пустые']]:[['all','Все'],['zero','Значение 0'],['other','Остальные']];
 $('collType').innerHTML=chips('status',choices,filterStatus);
 let list=w[sub].map((p,i)=>{
  let state=has(p.key)?val(p.key):p.value;
  let title=plots?plotTitle(p):({doors:'Дверь',gordos:'Гордо',pods:'Капсула'}[sub]);
  let detail=plots?(p.type===1?'':state.length+' улучш. · '+p.slots.length+' сл.'):('Значение '+state+(p.extra?' · доп. '+p.extra:''));
  if(!includesText([title,p.id,i+1].join(' '),q)||filterStatus!=='all'&&(plots?(filterStatus==='used')!==(p.type!==1):(filterStatus==='zero')!==(state===0)))return '';
  return line(plots?'plot':'record',title+' №'+(i+1),p.id+(detail?' · '+detail:''),'',i)
 }).join('');
 $('collection').innerHTML=card(log(list))
}
function plotSheet(i,keep=false){
 const p=w.plots[i],values=val(p.key),opts=R.plotUp[p.type]||[];
 sheet('plot',plotTitle(p),split(hint(p.id+' · тип '+p.type+(p.crop?' · культура '+p.crop:'')),btn('namePlot','Назвать','mini',i))+
 (p.slots.length?group('Слоты')+grid(p.slots.map(sl=>stack(slotButton(sl.key)+hint(({food:'Корм',plort:'Сборщик',storage:'Хранение'})[sl.typ]))).join('')):'')+
 (opts.length?group('Улучшения')+expertHint()+log(opts.map(n=>sw('plotUp',plotNames[n],'ID '+n,values.includes(n),i+','+n)).join('')):'')+
 (!opts.length&&!p.slots.length?hint('Для этой записи доступен только просмотр.'):'')+hint('Смена типа постройки и создание дополнительных слотов недоступны.'),keep)
}
function record(i){
 let p=w[sub][i],k=p.key;
 if(!has(k))return sheet('record',p.id,hint('Нестандартная запись · '+p.value+' / '+(p.extra||0)+'. Доступен просмотр.'));
 needAdvanced();
 if(sub==='gordos')return numberSheet(k,p.id,100,[-1,0,10,20,30]);
 let v=val(k);ask(p.id,hint('Статус '+v+' → '+(1-v))+warn(sub==='pods'?'Изменение статуса может пропустить выдачу содержимого капсулы.':'Статус двери может зависеть от прогресса мира.'),'Сменить статус',()=>editChanges(p.id,{[k]:1-v}))
}


function gadgetTitle(n){
 const tier=['I','II','III','IV'];
 const color=['розовый','синий','фиолетовый','серый','зелёный','красный','янтарный','золотой','ягодный','шоколадный','карамельный'];
 if(n>=100&&n<=123&&n%10<4)return ['Бур','Насос','Пасека'][Math.floor(n/10)-10]+' · '+tier[n%10];
 if(n>=200&&n<=210)return 'Телепорт · '+color[n-200];
 if(n>=300&&n<=310)return 'Парное хранилище · '+color[n-300];
 if(n>=500&&n<=510)return 'Светильник · '+color[n-500];
 if(n>=600&&n<=611)return 'Капсула стиля · '+['Усы','Очки','Галстук','Глазки','Строгость','Умник','Милашка','Корона','Денди','Пират','Герой','Галактика'][n-600];
 if(n>=700&&n<=702)return 'Ловушка Гордо · '+tier[n-700];
 const device={390:'Терминал рынка',400:'Медицинская станция',410:'Гидротурель',411:'Супергидротурель',430:'Успокаивающий колокол',460:'Пружинная платформа',461:'Кактус в горшке',462:'Терминал НПЗ',463:'Кольцо для слаймбола',464:'Сцена для слаймов',465:'Сеть для эха',699:'Снятие аксессуаров',18000:'Дрон',18001:'Продвинутый дрон',19000:'Клонатор кур',19001:'Переносной кран',19002:'Фруктовая приманка',19003:'Переносное пугало',19005:'Ускоритель',19006:'Овощная приманка',19007:'Мясная приманка'};
 const deco={110:['Губчатое дерево','Губчатый куст','Розовые кораллы','Коралловая трава'],120:['Мшистое дерево','Мшистый пень','Светящиеся шишки','Полевые цветы','Большой гриб'],130:['Мятная трава','Синие кораллы','Гексиум','Кристаллы','Огненные цветы'],140:['Солнечное дерево','Зелёная трава','Звёздные цветы','Разрушенная колонна','Светящиеся палочки','Кристальное бра'],150:['Огненное стекло','Громовое стекло','Стеклянная башня','Пальма','Росток пальмы','Витая трава','Колонна пустыни','Блоки пустыни'],160:['Камни пещеры','Светящиеся камни','Резные камни','Персиковое дерево','Дикие кораллы','Дикая трава','Хлопковые цветы'],170:['Магнитный массив I','Магнитный массив II','Магнитный массив III','Магнитный массив IV','Быстрая трава','Игольчатое дерево'],171:['Батарейная башня','Цифровая панель','Цифровой куст','Цифровое дерево','Полевой набор','Контейнер снабжения']};
 return device[n]||deco[Math.floor(n/100)]?.[n%100]||'Устройство №'+n
}
function labView(){
 if(sub==='main')return stack(titleRow('Наука о слаймах')+card(log(['refinery','plans','gadgets'].filter(has).map((k,i)=>line('section',props[k],val(k).length+' записей в файле',['lab','book','box'][i],k)).join('')))+
 hint('Ресурсы, купленные чертежи и готовые устройства хранятся отдельно. Для доступа к ним в игре нужна лаборатория.'));
 return stack(titleRow(props[sub])+hint(sub==='refinery'?'До 999 единиц каждого ресурса.':'Идентификаторы и названия гаджетов могут отличаться в мобильной версии.')+
 (sub!=='refinery'?expertHint():btn('fillLab','Заполнить НПЗ до 999','tone'))+search('labSearch','Название или ID')+'<div id="labItems"></div>')
}
function filterLab(){
 let q=$('labSearch').value,ref=sub==='refinery',plans=sub==='plans',bag=val(sub),dict=plans?{}:Object.fromEntries(bag);
 let ids=[...new Set((plans?bag:bag.map(x=>x[0])).concat(ref?R.resources:R.gadgetIds))];
 $('labItems').innerHTML=card(log(ids.map(id=>{
  let title=ref?itemName(id):gadgetTitle(id);
  if(!includesText(title+' '+id,q))return '';
  if(!(ref?R.resources:R.gadgetIds).includes(id))return '<div class="line">'+text('ID '+id,'Только просмотр'+(plans?'':' · '+dict[id]))+'</div>';
  if(plans)return sw('plan',title,'ID '+id,bag.includes(id),id);
  return btn('bagItem',(ref?pic(id):'')+text(title,'ID '+id)+'<b>'+fmt(dict[id]||0)+'</b>','line',id)
 }).join('')))
}
function setBag(k,ids,n){
 let data=val(k).map(([id,count])=>[id,ids.includes(id)?n:count]);
 for(let id of ids)if(!data.some(t=>t[0]===id)&&n)data.push([id,n]);
 editChanges(props[k],{[k]:data})
}
function bagItem(id){
 const ref=sub==='refinery';if(!ref)needAdvanced();
 edit={id,k:sub};let cur=val(sub).find(x=>x[0]===id);
 sheet('bag',ref?itemName(id):gadgetTitle(id),num('amount',cur?cur[1]:0,'Количество')+
 chips('amount',(ref?[0,1,100,500,999]:[0,1,5,10,99]).map(x=>[x,x]),null)+big('setBag','Применить','check'))
}
const kind=o=>has('kind'+o.id)?val('kind'+o.id):o.type;
const pos=o=>val('obj'+o.id);
const distance=o=>Math.hypot(...pos(o).map((n,i)=>n-val('position')[i]));
function setupObjects(){
 let q=$('objectSearch').value,objects=w.actors.filter(o=>includesText([o.id,kind(o),itemName(kind(o))].join(' '),q));
 objects.sort((a,b)=>distance(a)-distance(b));
 let count=40,total=Math.ceil(objects.length/count);cardPage=Math.max(0,Math.min(cardPage,total-1));
 const tabs=split(btn('prev','←','mini','',cardPage?'':'disabled'),hint(objects.length+' шт. · '+(cardPage+1)+' / '+Math.max(1,total)),btn('next','→','mini','',cardPage+1<total?'':'disabled'));
 $('objectList').innerHTML=stack(tabs+card(log(objects.slice(cardPage*count,cardPage*count+count).map(o=>btn('actor',pic(kind(o))+text(itemName(kind(o)),'№'+o.id+' · '+xyz(pos(o)))+'<small>'+fmt(distance(o))+' м</small>','line',o.id)).join('')))+tabs)
}
const actor=id=>w.actors.find(x=>x.id===+id);
function actorSheet(id){
 let o=actor(id),n=kind(o);
 sheet('actor',itemName(n),hint('Объект №'+o.id+' · тип '+n+' · '+fmt(distance(o))+' м от игрока')+card('<b>'+xyz(pos(o))+'</b>'+btn('showActor','Показать на схеме','tone',id))+expertHint()+
 (prefs.advanced?stack(warn('Высота и препятствия не проверяются. Объект может принадлежать другой области.')+
 grid(btn('actorHere','Перенести ко мне','',id)+btn('goActor','К объекту','',id))+
 btn('actorCoords','Изменить XYZ','',id)+
 (has('kind'+id)?group('Сменить вид')+grid(R.slimes.map(x=>btn('swap',pic(x)+esc(itemName(x)),'item '+(n===x?'chosen':''),id+','+x)).join(''),3):'')):''))
}
function keyTitle(k){
 if(props[k])return props[k];
 if(k.startsWith('slot'))return slotTitle(k);
 if(k.startsWith('price'))return 'Рынок · '+itemName(+k.slice(5));
 if(k.startsWith('obj'))return 'Позиция объекта №'+k.slice(3);
 if(k.startsWith('kind'))return 'Вид объекта №'+k.slice(4);
 for(let a of ['plots','gordos','doors','pods']){
  let row=w[a].find(p=>p.key===k||p.slots?.some(t=>t.key===k));
  if(row)return row.id+(row.key===k?'':' · слот '+(1+row.slots.findIndex(t=>t.key===k)))
 }
 return k
}
function display(k,v){
 if(k.startsWith('price')&&v>0&&v<.005)return '<0,005';
 if(/^(slot\d|plot\d+s)/.test(k))return v[0]?itemName(v[0])+' × '+fmt(v[1]):'Пусто';
 if(k.startsWith('kind'))return itemName(v);
 if(/^(obj|position|facing)/.test(k))return xyz(v);
 return Array.isArray(v)?v.join(', '):fmt(v)
}
function describe(k){
 let v=val(k),old=w.fields[k].value;
 if(['gadgets','refinery'].includes(k)){
  let prev=Object.fromEntries(old);
  return v.filter(([id,n])=>n!==prev[id]).map(([id,n])=>(k==='gadgets'?gadgetTitle(id):itemName(id))+' '+(prev[id]||0)+' → '+n).join(' · ')
 }
 if(['skills','plans'].includes(k)){
  const label=id=>k==='skills'?skillNames[id]||id:gadgetTitle(id);
  return v.filter(id=>!old.includes(id)).map(id=>'+ '+label(id)).concat(old.filter(id=>!v.includes(id)).map(id=>'− '+label(id))).join(' · ')
 }
 return (display(k,old)||'—')+' → '+(display(k,v)||'—')
}
function review(){
 sheet('review','Сохранить мир',hint(session.remote?'Закрой игру. Перед записью редактор проверит исходный файл и создаст резервную копию.':'Мир открыт для экспорта. Исходный файл останется без изменений.')+
 (dirty()?log(Object.keys(changes).map(k=>'<div class="line">'+text(keyTitle(k),describe(k))+ib('revert','undo','Убрать изменение',k)+'</div>').join('')):hint('Пока нет изменений.'))+
 (dirty()&&Object.keys(changes).some(k=>/^(time|door|pod|gordo|kind|obj|plot|price|gadgets|plans|position|region|zee)/.test(k))?warn('Есть правки мира. После загрузки проверь результат на копии.'):'')+
 '<div class="footer stack">'+(session.remote&&dirty()?big('save','Записать в игру','save'):'')+btn('export','Экспортировать копию','tone full')+'</div>')
}
function historySheet(){
 const recent=get(keyOf('history'),[]);
 sheet('history','История',grid(btn('undo','Отменить','','',history.length?'':'disabled')+btn('redo','Повторить','','',redo.length?'':'disabled'))+
 group('Текущая сессия')+log(history.slice().reverse().map(t=>'<div class="line">'+text(t.title)+'</div>').join(''))+
 group('Записи в игру')+log(recent.map(t=>'<div class="line">'+text(t.date,t.list.join(' · '))+'</div>').join('')))
}
function rememberTravel(){
 if(!changes.position&&!changes.region)return;
 put(keyOf('return'),{name:'Назад',xyz:w.fields.position.value,dir:w.fields.facing.value,region:w.fields.region?.value??null})
}
function write(exporting){
 close();task('Проверяю структуру мира…',()=>{
  let next=R.patch(w,changes),checked=R.read(next);
  let result=call(exporting?'export':'save',session.token+':'+btoa(R.binary(next)));
  if(exporting){waitingExport=true;return}
  let local=true;
  try{
   rememberTravel();
   put(keyOf('history'),[{date:new Date().toLocaleString('ru-RU'),list:Object.keys(changes).map(keyTitle)},...get(keyOf('history'),[])].slice(0,15))
  }catch(e){local=false}
  w=checked;changes={};history=[];redo=[];render(true);
  sheet('saved','Мир сохранён',hint('Запусти игру и загрузи этот мир.')+card('<h3>Резервная копия</h3>'+hint(result.backup))+
   (local?'':warn('Для локальной истории не хватило места. Сам мир записан.'))+big('close','Готово','check'))
 })
}


let viewport=null,picture=null,photoMode=false,layer='marks',hits=[],focusId=null,photoVersion=0,paintId=0;
const regionNow=()=>has('region')?val('region'):null;
const worldXY=v=>[v[0],-v[2]];
function resetMap(){
 viewport=null;picture=null;photoMode=false;layer='marks';focusId=null;hits=[];photoVersion++;
 if(!w)return;
 const uri=get(keyOf('photo'),null);
 if(uri)loadPicture(uri,false)
}
function loadPicture(uri,save){
 const version=++photoVersion,image=new Image();
 image.onload=()=>{
  if(version!==photoVersion)return;
  try{
   if(save){
    let scale=Math.min(1,2200/Math.max(image.width,image.height));
    const canvas=document.createElement('canvas');canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    let compressed=canvas.toDataURL('image/jpeg',.84);
    if(compressed.length>2300000)compressed=canvas.toDataURL('image/jpeg',.62);
    put(keyOf('photo'),compressed);
    saveMarks(markList.map(m=>({...m,pin:null})));
   }
   picture=image;photoMode=true;viewport=null;layer='marks';if(page==='map')render(true);
   if(save)toast('Коснись места на картинке и привяжи к нему метку')
  }catch(e){fail(e)}
 };
 image.onerror=()=>toast('Не удалось прочитать изображение');image.src=uri
}
function saveMarks(next){put(keyOf('marks'),next);markList=next}
function addMark(name,asHome,location=locationNow(),pin=null){
 let marks=asHome?markList.filter(m=>!m.home):markList.slice();
 if(marks.length>=200)throw Error('Максимум 200 меток на мир');
 let mark={name,home:asHome,...location,pin};
 saveMarks(asHome?[mark,...marks]:[...marks,mark]);close();render(true);toast('Метка сохранена на телефоне')
}
function setHome(){
 ask('Задать дом?',hint('Встань возле дома в игре и сохранись, затем открой свежий мир. Дома будет вот эта позиция из файла.')+card('<b>'+xyz(val('position'))+'</b>'+hint('Регион '+(regionNow()??'не распознан')))+(home()?warn('Старая точка дома заменится.'):''),
 'Я дома',()=>addMark('Дом',true))
}
function travel(m){
 if(!m||!m.xyz)throw Error('Метка недоступна');
 let set={position:m.xyz};
 if(m.dir)set.facing=m.dir;
 if(m.region!=null&&m.region!==regionNow()){
  if(!has('region'))throw Error('Регион текущего мира не определён');
  needAdvanced();set.region=m.region
 }
 ask('Переместиться?',card('<h3>'+esc(m.name)+'</h3>'+hint('XYZ  '+xyz(m.xyz))+(set.region!=null?warn('Будет изменён регион мира.'):'') )+
 hint('Перенос применится после сохранения правок и повторной загрузки мира в игре.'),'Перенести',()=>{
  editChanges('Телепорт · '+m.name,set);viewport=null;render(true);toast('Позиция выбрана. Нажми «Сохранить» вверху.')
 })
}
function coordinates(at,key='position'){
 needAdvanced();edit={k:key};
 sheet('coords',key==='position'?'Телепорт по XYZ':'Позиция объекта',warn('Высота Y задаётся вручную. Проверь, что точка находится над землёй и в нужной области.')+
 ['X','Y','Z'].map((s,i)=>num('v'+i,Number(at[i].toFixed(6)),s)).join('')+
 (key==='position'&&has('region')?num('region',regionNow(),'Регион'):'')+big('coordOK','Применить','check'))
}
function markSheet(i){
 let m=markList[i];
 sheet('mark',m.name,hint('XYZ  '+xyz(m.xyz)+' · регион '+(m.region??'—'))+
 big('goMark','Телепорт','target',i)+grid(btn('findMark','На карте','',i)+btn('renameMark','Переименовать','',i))+
 (m.pin?btn('unpin','Убрать привязку к фото','',i):'')+btn('delMark','Удалить метку','danger',i))
}
// An affine projection can be calibrated independently for each region.
// Prefer well-separated points to reduce error from finger placement.
function projection(){
 if(!picture)return null;
 let marks=markList.filter(m=>m.pin&&m.region===regionNow()).slice(0,40);
 if(marks.length<3)return null;
 let area=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
 let best=0,result=null;
 for(let i=0;i<marks.length-2;i++)for(let j=i+1;j<marks.length-1;j++)for(let k=j+1;k<marks.length;k++){
  const trio=[marks[i],marks[j],marks[k]],a=trio.map(m=>worldXY(m.xyz)),b=trio.map(m=>m.pin);
  const x=Math.abs(area(...a)),y=Math.abs(area(...b));
  if(x>5&&y>.0001&&x*y>best){best=x*y;result=[a,b]}
 }
 if(!result)return null;
 function map(p,[a,b,c],[d,e,f]){
  const t=area(a,b,c),u=area(a,p,c)/t,v=area(a,b,p)/t;
  return d.map((n,i)=>n+(e[i]-n)*u+(f[i]-n)*v)
 }
 let [a,b]=result;
 return {to:p=>map(p,a,b),from:p=>map(p,b,a)}
}
function mapView(){
 const back=get(keyOf('return'),null),bound=markList.filter(m=>m.pin&&m.region===regionNow()).length;
 let calibrated=photoMode&&projection();
 let actions=grid(btn('home',ico('home')+(home()?'Домой':'Задать дом'),'primary')+btn('addMark',ico('pin')+'Метка','tone'));
 let legend=photoMode?(calibrated?'Карта привязана по трём точкам. Положение остальных объектов приблизительное.':'Коснись места на скриншоте и укажи метку. Для проекции игрока нужны три разнесённые точки одного региона. Привязано '+bound+'.'):'Верх схемы — ось +Z. Перемещай карту пальцем и меняй масштаб щипком. Высота и стены на схеме не видны.';
 return stack(split(titleRow('Карта'),row(btn('image',ico('pic')+' Скриншот','tone mini'),ib('mapHelp','dots','Помощь')))+
 (picture?chips('viewMode',[['image','Моя карта'],['coords','Схема']],photoMode?'image':'coords'):'')+
 '<div class="map"><canvas id="canvas"></canvas><div class="maptools">'+ib('zoom','plus','Приблизить',1)+ib('zoom','minus','Отдалить',-1)+ib('center','locate','Центр')+'</div><div class="caption" id="caption"></div></div>'+
 ((!photoMode||calibrated)?chips('layer',[['marks','Метки'],['slime','Слаймы'],['food','Еда'],['plort','Плорты'],['all','Все объекты']],layer):'')+
 actions+hint(legend)+card(split(text('Игрок · регион '+(regionNow()??'—'),xyz(val('position'))),prefs.advanced?btn('coords','XYZ','mini'):'')+
 (back?line('return','Вернуться',xyz(back.xyz),'undo'):'')+
 (home()?btn('setHome','Переназначить дом','mini'):'') )+
 group('Мои метки',btn('addMark','Добавить','mini tone'))+
 (markList.length?card(log(markList.map((m,i)=>line('mark',m.name,xyz(m.xyz)+(m.pin?' · фото':''),m.home?'home':'pin',i)).join(''))):hint('Сохрани позицию игрока, чтобы потом к ней вернуться. Метки привязаны к этому миру.'))+
 line('sectionActors','Все объекты',w.actors.length+' в файле · поиск по названию и ID','box'))
}
const photoXY=pin=>[pin[0]*picture.width,pin[1]*picture.height];
function recenter(center=null){
 let c=$('canvas');if(!c)return;
 viewport={x:0,y:0,s:1};
 if(photoMode){viewport.s=Math.min(c.clientWidth/picture.width,c.clientHeight/picture.height);viewport.x=picture.width/2;viewport.y=picture.height/2}
 else{[viewport.x,viewport.y]=worldXY(val('position'));viewport.s=Math.max(1,c.clientWidth/120)}
 if(center)[viewport.x,viewport.y]=center
}
function zoom(f,at){
 let v=viewport,c=$('canvas');if(!c||!v)return;
 let s=Math.max(photoMode?.018:.025,Math.min(v.s*f,photoMode?14:85));
 if(at){v.x+=(at[0]-c.clientWidth/2)*(1/v.s-1/s);v.y+=(at[1]-c.clientHeight/2)*(1/v.s-1/s)}
 v.s=s;redraw()
}
function redraw(){cancelAnimationFrame(paintId);paintId=requestAnimationFrame(draw)}
function draw(){
 const canvas=$('canvas');if(!canvas)return;
 if(!viewport)recenter();
 let ctx=canvas.getContext('2d'),d=Math.min(devicePixelRatio||1,3),width=canvas.clientWidth,height=canvas.clientHeight;
 canvas.width=width*d;canvas.height=height*d;ctx.scale(d,d);
 const {x,y,s}=viewport,css=getComputedStyle(document.documentElement),ink=k=>css.getPropertyValue('--'+k).trim();
 let project=photoMode?projection():null;
 const screen=p=>[(p[0]-x)*s+width/2,(p[1]-y)*s+height/2];
 let camera=p=>photoMode?(project?screen(photoXY(project.to(worldXY(p)))):null):screen(worldXY(p));
 const visible=pt=>pt&&pt[0]>=-12&&pt[1]>=-12&&pt[0]<width+12&&pt[1]<height+12;
 hits=[];
 if(photoMode)ctx.drawImage(picture,...screen([0,0]),picture.width*s,picture.height*s);
 else{
  let unit=10**Math.round(Math.log10(59/s));if(unit*s<34)unit*=2;if(unit*s>110)unit/=2;
  const step=unit*s,origin=screen([0,0]);ctx.strokeStyle=ink('line');ctx.lineWidth=.8;ctx.beginPath();
  for(let i=origin[0]%step;i<width;i+=step){ctx.moveTo(i,0);ctx.lineTo(i,height)}
  for(let i=origin[1]%step;i<height;i+=step){ctx.moveTo(0,i);ctx.lineTo(width,i)}
  ctx.stroke();ctx.fillStyle=ink('muted');ctx.font='11px sans-serif';ctx.fillText('↑ Z     X →',12,20)
 }
 function dot(pt,r,color,outline=false){
  ctx.beginPath();ctx.arc(...pt,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
  if(outline){ctx.lineWidth=2;ctx.strokeStyle='#101317';ctx.stroke()}
 }
 let count=0;
 if((!photoMode||project)&&layer!=='marks'){
  for(let o of w.actors){
   const id=kind(o);
   if(layer!=='all'&&!groups[layer][1].includes(id))continue;
   let pt=camera(pos(o));if(!visible(pt))continue;
   count++;let color=R.slimes.includes(id)?'#ff83be':R.food.includes(id)?'#ffd172':R.plorts.includes(id)?'#70cffd':'#b298f8';
   dot(pt,o.id===focusId?8:3.6,color,true);hits.push({pt,actor:o.id})
  }
 }
 for(let [i,m] of markList.entries()){
  let pt=photoMode&&m.pin?screen(photoXY(m.pin)):m.region===regionNow()?camera(m.xyz):null;
  if(!visible(pt))continue;
  dot(pt,8,m.home?'#ffcd63':'#94bfff',true);hits.push({pt,mark:i});
  ctx.font='bold 12px sans-serif';ctx.strokeStyle='#101317';ctx.lineWidth=3.5;ctx.fillStyle='#fff';
  let label=m.name.slice(0,20);ctx.strokeText(label,pt[0]+10,pt[1]+4);ctx.fillText(label,pt[0]+10,pt[1]+4)
 }
 const player=camera(val('position'));
 if(visible(player)){dot(player,7,'#fff',true);dot(player,4,'#16ae7e')}
 $('caption').textContent=(photoMode?(project?'Проекция':'Скриншот'):'X '+fmt(x)+'  Z '+fmt(-y))+(layer!=='marks'?' · '+count+' шт.':'')
}
function mapTap(at){
 let c=$('canvas'),v=viewport;if(!v)return;
 const [x,y]=[v.x+(at[0]-c.clientWidth/2)/v.s,v.y+(at[1]-c.clientHeight/2)/v.s];
 let nearby=hits.map(h=>({...h,dist:Math.hypot(h.pt[0]-at[0],h.pt[1]-at[1])})).filter(h=>h.dist<16).sort((a,b)=>a.dist-b.dist).slice(0,12);
 let near=nearby.map(h=>h.mark!=null?line('mark',markList[h.mark].name,'Метка','pin',h.mark):line('actor',itemName(kind(actor(h.actor))),'№'+h.actor,'box',h.actor)).join('');
 let p=[x,y],pin=null;
 if(photoMode){
  pin=[x/picture.width,y/picture.height];
  if(pin.some(t=>t<0||t>1))return toast('Выбери место внутри изображения');
  p=projection()?.from(pin)
 }
 edit={pin,p};
 let away=p?[p[0],val('position')[1],-p[1]]:null;
 if(nearby.length===1&&!photoMode&&nearby[0].mark!=null)return markSheet(nearby[0].mark);
 sheet('tap','Точка карты',near+
 (away?hint('X '+fmt(away[0])+' · Z '+fmt(away[2])+' · высота неизвестна')+(prefs.advanced?btn('tapCoords','Задать высоту и перейти','tone'):hint('Для ручного ввода высоты включи экспериментальные правки в «Ещё».')):'')+
 (pin?group('Привязать к скриншоту')+btn('pinHere','Текущее место игрока','tone')+
 markList.map((m,i)=>line('pinMark',m.name,m.pin?'Переместить значок':'Привязать метку','pin',i)).join(''):''))
}
function bindMap(){
 let c=$('canvas'),pointers=new Map(),initial=null,moved=false;
 const point=e=>{let r=c.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
 if(!viewport)recenter();redraw();
 c.onpointerdown=e=>{
  c.setPointerCapture(e.pointerId);let p=point(e);pointers.set(e.pointerId,p);
  if(pointers.size===1){initial=p;moved=false}else moved=true
 };
 c.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return;
  let p=point(e),last=pointers.get(e.pointerId);
  if(Math.hypot(p[0]-initial[0],p[1]-initial[1])>5)moved=true;
  if(pointers.size>1){
   let other=Array.from(pointers).find(t=>t[0]!==e.pointerId)[1],dist=t=>Math.max(3,Math.hypot(other[0]-t[0],other[1]-t[1]));
   zoom(dist(p)/dist(last),other)
  }else if(moved){viewport.x-=(p[0]-last[0])/viewport.s;viewport.y-=(p[1]-last[1])/viewport.s;redraw()}
  pointers.set(e.pointerId,p)
 };
 c.onpointercancel=e=>{pointers.delete(e.pointerId);moved=true};
 c.onpointerup=e=>{pointers.delete(e.pointerId)};
 // Opening a sheet during pointerup would let Android's synthesized click hit the backdrop.
 c.onclick=e=>{if(!moved&&!pointers.size)try{mapTap(point(e))}catch(err){fail(err)}};
 c.onwheel=e=>{e.preventDefault();zoom(e.deltaY<0?1.2:1/1.2,point(e))}
}
window.addEventListener('resize',()=>{if(page==='map')redraw()});


function worldBack(){
 if(busy)return;
 if(modal)return close();
 if(page==='start')return N.ui('exit');
 if(!w)return changePage('start');
 if(sub!=='main')return changePage(page);
 if(page!=='player')return changePage('player');
 leave()
}
function run(a,id){
 let n=+id;
 switch(a){
  case 'back':return worldBack();
  case 'leave':return leave();
  case 'close':return close();
  case 'yes':{let fn=pending;close();if(fn)fn();return}
  case 'nameOK':{
   let name=$('newName').value.trim();if(!name)throw Error('Введи название');let fn=pending;close();return fn(name)
  }
  case 'page':return changePage(id);
  case 'section':filterStatus='all';return changePage(page,id);
  case 'opts':return changePage('opts');
  case 'about':return sheet('about','SRML World 0.2.1',hint('Автономный редактор сохранений Slime Rancher Mobile 1.1.1103 на основе SRML Game Tools.')+hint('Карта и настройки хранятся на устройстве. После изменений в игре заново открой мир в редакторе.')+hint('Классическое меню использует прежнее оформление. Лицензия MIT находится в assets/world/LICENSE.'));
  case 'classic':return (w&&dirty())?toast('Сохрани или отмени правки перед переходом'):N.ui('classic');
  case 'fileIssue':{let r=worlds.find(x=>String(x.id)===id);return fileIssue(r,r.reason)}
  case 'classicOpen':return ask('Открыть в классическом редакторе?',hint('Будет создана резервная копия исходного файла.'),'Открыть',()=>task('Создаю копию…',()=>call('classicOpen',id)));
  case 'demo':case 'open':case 'copy':return task('Разбираю мир…',()=>{try{openWorld(call(a==='demo'?'template':a,id))}catch(e){if(a==='open')fileIssue(worlds.find(x=>String(x.id)===id),e.message);else throw e}});
  case 'copies':return copies();
  case 'restore':return ask('Восстановить копию?',hint('Закрой игру. Текущий файл будет скопирован, затем заменён выбранной версией.'),'Восстановить',()=>task('Восстанавливаю мир…',()=>{call('restore',id);toast('Копия восстановлена');worlds=null;setTimeout(scan,100)}));
  case 'file':return N.ui('file');
  case 'perm':return N.ui('permission');
  case 'scan':render(true);return scan();
  case 'theme':put('theme',id);theme=id;themeApply();return render(true);
  case 'setHex':return setAccent($('hex').value);
  case 'color':return setAccent(id);
  case 'expert':prefs.advanced=!prefs.advanced;put('prefs',prefs);return render(true);
  case 'review':return review();
  case 'history':return historySheet();
  case 'revert':{
   const set={[id]:w.fields[id].value};
   if(['position','facing','region'].includes(id))for(let k of ['position','facing','region'])if(has(k))set[k]=w.fields[k].value;
   editChanges('Сброс · '+keyTitle(id),set);return review()
  }
  case 'undo':case 'redo':return step(a);
  case 'save':return ask('Записать в игру?',hint('Мир «'+w.name+'» · '+session.source)+hint('Игра должна быть полностью закрыта.'),'Записать',()=>write(false));
  case 'export':return write(true);
  case 'number':return numberSheet(id);
  case 'amount':$('amount').value=id;return;
  case 'setNumber':return editChanges(edit.title,{[edit.k]:getNum('amount')});
  case 'skills':return skillsSheet();
  case 'skill':return toggleSkill(n);
  case 'maxSkills':return editChanges('Все улучшения',{skills:[...new Set(val('skills').concat(R.skills))]});
  case 'slot':return slotSheet(id);
  case 'choose':edit.id=n;return filterItems();
  case 'cat':edit.tab=id;$('itemSearch').value='';$('items').scrollTop=0;return filterItems();
  case 'favorite':fav=fav.includes(edit.id)?fav.filter(x=>x!==edit.id):fav.concat(edit.id);put('favorites',fav);return filterItems();
  case 'empty':return editChanges(slotTitle(edit.k),{[edit.k]:[0,0]});
  case 'useItem':{
   if(!edit.id)throw Error('Сначала выбери предмет');
   let set={[edit.k]:[edit.id,getNum('amount')]};
   if(edit.k==='slot4'&&!val('skills').includes(13))set.skills=val('skills').concat(13);
   return editChanges(slotTitle(edit.k)+' · '+itemName(edit.id),set)
  }
  case 'presets':return presetsSheet();
  case 'savePreset':return nameSheet('Новый набор','Набор '+(presets.length+1),title=>{
   const set=Object.fromEntries(packKeys().map(k=>[k,val(k)]));
   if(presets.length>=40)throw Error('Максимум 40 наборов');
   presets.push({title,set});put('presets',presets);presetsSheet()
  });
  case 'delPreset':return ask('Удалить набор?',hint(presets[n].title),'Удалить',()=>{presets.splice(n,1);put('presets',presets);presetsSheet()},true);
  case 'usePreset':{
   let p=presets[n],set={...p.set};if(set.slot4?.[0]&&!val('skills').includes(13))set.skills=val('skills').concat(13);
   return editChanges('Набор · '+p.title,set)
  }
  case 'status':filterStatus=id;return filterCollection();
  case 'plot':return plotSheet(n);
  case 'namePlot':return nameSheet('Имя участка',plotTitle(w.plots[n]),name=>{put(keyOf('plotName'+w.plots[n].id),name);render(true);plotSheet(n)});
  case 'plotUp':{
   needAdvanced();let [i,u]=id.split(',').map(Number),p=w.plots[i],old=val(p.key);
   editChanges(plotTitle(p)+' · '+plotNames[u],{[p.key]:old.includes(u)?old.filter(x=>x!==u):old.concat(u)},false);
   render(true);return plotSheet(i,true)
  }
  case 'record':return record(n);
  case 'time':needAdvanced();return numberSheet('time');
  case 'marketReset':needAdvanced();return ask('Сбросить насыщение?',hint('Изменятся все '+w.market.length+' позиций рынка.'),'Сбросить',()=>editChanges('Сброс рынка',Object.fromEntries(w.market.map(x=>['price'+x,0]))));
  case 'price':needAdvanced();return numberSheet('price'+id,itemName(n),100000,[0,10,50,100]);
  case 'plan':{
   needAdvanced();let old=val('plans');return editChanges(gadgetTitle(n),{plans:old.includes(n)?old.filter(x=>x!==n):old.concat(n)})
  }
  case 'bagItem':return bagItem(n);
  case 'setBag':return setBag(edit.k,[edit.id],getNum('amount'));
  case 'fillLab':return ask('Заполнить НПЗ?',hint('Все известные ресурсы будут доведены до 999.'),'Заполнить',()=>setBag('refinery',R.resources,999));
  case 'prev':case 'next':cardPage+=a==='prev'?-1:1;setupObjects();window.scrollTo(0,0);return;
  case 'actor':return actorSheet(id);
  case 'actorHere':{
   needAdvanced();let [x,y,z]=val('position');return editChanges('Объект №'+id+' к игроку',{['obj'+id]:[x+1,y+.6,z]})
  }
  case 'goActor':{
   needAdvanced();let [x,y,z]=pos(actor(id));return travel({name:itemName(kind(actor(id))),xyz:[x+1,y+1,z]})
  }
  case 'actorCoords':return coordinates(pos(actor(id)),'obj'+id);
  case 'swap':{
   needAdvanced();let [i,t]=id.split(',').map(Number);return editChanges('Смена вида №'+i,{['kind'+i]:t})
  }
  case 'showActor':photoMode=false;layer='all';focusId=n;changePage('map');recenter(worldXY(pos(actor(id))));return redraw();
  case 'home':return home()?travel(home()):setHome();
  case 'setHome':return setHome();
  case 'return':return travel(get(keyOf('return'),null));
  case 'addMark':return nameSheet('Запомнить позицию','Метка '+(markList.length+1),name=>addMark(name,false));
  case 'mark':return markSheet(n);
  case 'renameMark':return nameSheet('Изменить имя',markList[n].name,name=>{saveMarks(markList.map((m,i)=>i===n?{...m,name}:m));render(true)});
  case 'delMark':return ask('Удалить метку?',hint(markList[n].name),'Удалить',()=>{saveMarks(markList.filter((m,i)=>i!==n));render(true)},true);
  case 'goMark':return travel(markList[n]);
  case 'findMark':{
   let m=markList[n];photoMode=!!(picture&&m.pin);if(!photoMode&&m.region!==regionNow())throw Error('Метка в другом регионе');
   close();viewport=null;render();recenter(photoMode?photoXY(m.pin):worldXY(m.xyz));return redraw()
  }
  case 'coords':return coordinates(val('position'));
  case 'coordOK':{
   let xyz=[0,1,2].map(i=>getNum('v'+i));
   if(edit.k==='position')return travel({name:'Ручные координаты',xyz,region:has('region')?getNum('region'):null});
   return editChanges('Позиция объекта',{[edit.k]:xyz})
  }
  case 'zoom':return zoom(n>0?1.55:1/1.55);
  case 'center':recenter();return redraw();
  case 'layer':layer=id;focusId=null;return render(true);
  case 'sectionActors':return changePage('ranch','actors');
  case 'viewMode':photoMode=id==='image';layer='marks';viewport=null;return render(true);
  case 'image':return picture?ask('Заменить скриншот?',hint('Список меток сохранится, привязки к прежней картинке будут сброшены.'),'Выбрать',()=>N.ui('image')):N.ui('image');
  case 'mapHelp':return sheet('maphelp','Как пользоваться картой',hint('1. Сохрани игру дома. Закрой её, открой мир здесь и нажми «Задать дом». Повтори с другими местами через «Метка».')+
   hint('2. Загрузи скриншот открытой карты. Коснись известного места и выбери его метку. Для расчёта остальных позиций привяжи три далёкие друг от друга точки, которые не лежат на одной линии.')+
   hint('3. Нажми метку, выбери «Телепорт», затем сохрани и загрузи мир. Проекция по скриншоту приблизительная. Только метки запоминают точную высоту.')+
   hint('Белый кружок с зелёной точкой — игрок. Оранжевый — дом. Синие — метки. Объекты из файла могут находиться на другой высоте или в другом регионе.')+(picture?btn('delImage','Удалить фото','danger'):''));
  case 'delImage':return ask('Удалить фото?',hint('Метки сохранятся на схеме.'),'Удалить',()=>{put(keyOf('photo'),null);saveMarks(markList.map(m=>({...m,pin:null})));resetMap();render()},true);
  case 'tapCoords':return coordinates([edit.p[0],val('position')[1],-edit.p[1]]);
  case 'pinHere':{let pin=edit.pin;return nameSheet('Где находится игрок?','Метка '+(markList.length+1),name=>addMark(name,false,locationNow(),pin))}
  case 'pinMark':case 'unpin':saveMarks(markList.map((m,i)=>n===i?{...m,pin:a==='pinMark'?edit.pin:null}:m));close();return render(true);
 }
}
document.addEventListener('click',e=>{
 if(busy)return;
 if(e.target===$('shade'))return close();
 let el=e.target.closest('[data-a]');if(!el)return;
 try{run(el.dataset.a,el.dataset.id)}catch(err){fail(err)}
});
document.addEventListener('input',e=>{
 try{switch(e.target.id){
  case 'colorPicker':return setAccent(e.target.value);
  case 'rgb0':case 'rgb1':case 'rgb2':return setAccent('#'+[0,1,2].map(i=>Number($('rgb'+i).value).toString(16).padStart(2,'0')).join(''));
  case 'itemSearch':return filterItems();
  case 'objectSearch':cardPage=0;return setupObjects();
  case 'collectionSearch':return filterCollection();
  case 'labSearch':return filterLab()
 }}catch(err){fail(err)}
});
window.receiveWorld=function(name,value){
 try{
  if(name==='opened')return task('Разбираю мир…',()=>openWorld(JSON.parse(value)));
  if(name==='image')return loadPicture('data:image/jpeg;base64,'+N.photo(),true);
  if(name==='error'){waitingExport=false;return toast(value,6500)}
  if(name==='cancel'){waitingExport=false;return}
  if(name==='exported'&&waitingExport&&session?.token===value){waitingExport=false;rememberTravel();return toast('Копия экспортирована. Оригинал не изменён.')}
  if(name==='permission'&&value!=='ok')toast(value==='offline'?'Запусти Shizuku':'Нет разрешения Shizuku');
  if(['permission','resume'].includes(name)&&page==='start'&&!modal&&!busy){render(true);scan()}
 }catch(e){fail(e)}
};
themeApply();render();scan();
setTimeout(()=>{if(page==='start'&&!modal&&!busy&&worlds==null){render(true);scan()}},1200);

