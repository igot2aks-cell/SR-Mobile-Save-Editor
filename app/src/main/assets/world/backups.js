'use strict';
const Copies=(()=>{
 let catalog,tab='all',pageIndex=0,query='';
 const size=n=>n>=1048576?fmt(n/1048576)+' МБ':fmt(n/1024)+' КБ';
 const source=r=>r.local?'Редактор':'Папка игры';
 function find(id){
  const row=catalog?.rows.find(r=>String(r.id)===id);
  if(!row)throw Error('Обнови список резервных копий');
  return row
 }
 function open(reset=true){
  if(w)throw Error('Сначала закрой открытый мир');
  return task('Загружаю копии…',()=>{
   if(reset){tab='all';query='';pageIndex=0}
   catalog=call('copies');
   show()
  })
 }
 function show(){
  const local=catalog.rows.filter(r=>r.local).length;
  const tabs=[['all','Все · '+catalog.rows.length],['private','Редактор · '+local],['game','Игра · '+(catalog.rows.length-local)]];
  sheet('copies','Резервные копии',
   hint('В редакторе · '+size(catalog.bytes||0)+'. Одинаковые версии в нём хранятся один раз.')+
   (catalog.bytes>256*1048576||local>100?warn('Накопилось много копий. Сохрани важные версии отдельно. Автоматического удаления нет.'):'')+
   (catalog.privateError?warn(catalog.privateError):'')+(catalog.gameError?warn(catalog.gameError):'')+
   (catalog.damaged?warn('Повреждены заголовки копий · '+catalog.damaged+'. Они не удалены.'):'')+
   (!catalog.online?hint('Без Shizuku можно открывать и экспортировать копии редактора. Для доступа к папке игры и восстановления подключи Shizuku.'):'')+
   chips('backupTab',tabs,tab)+
   '<input type="search" autocomplete="off" id="backupSearch" aria-label="Поиск резервных копий" placeholder="Имя файла или дата" value="'+esc(query)+'">'+
   '<div id="backupRows" class="inner"></div>'+
   (catalog.online?btn('backupFolder',ico('folder')+'Копия всей папки игры','tone'):'')+
   btn('backupRefresh',ico('refresh')+'Обновить','full'));
  rows(false)
 }
 function rows(first=true){
  if(first)pageIndex=0;query=$('backupSearch').value;
  const list=catalog.rows.filter(r=>(tab==='all'||(tab==='private')===r.local)&&includesText(r.name+' '+r.stamp,query));
  const size=25,total=Math.max(1,Math.ceil(list.length/size)),start=size*(pageIndex=Math.min(total-1,Math.max(0,pageIndex)));
  $('backupRows').innerHTML=(total>1?split(btn('backupPage','←','mini',-1,pageIndex?'':'disabled'),
    hint((pageIndex+1)+' / '+total),btn('backupPage','→','mini',1,pageIndex+1===total?'disabled':'')):'')+
   (list.length?log(list.slice(start,start+size).map(r=>line('backupInfo',r.name,r.stamp+' · '+source(r),r.local?'shield':'folder',r.id)).join('')):
    hint(catalog.rows.length?'Копий по этому запросу нет.':'Здесь появятся проверенные версии перед записью и восстановлением.'));
  $('backupRows').scrollTop=0
 }
 function info(id){
  const r=find(id);
  return task('Проверяю ZIP, мир и контрольную сумму…',()=>{
   const details=call('copyInfo',id),model=R.read(R.un64(details.payload));
   const canRestore=!model.warnings.length&&N.state()===2;
   sheet('backupInfo',model.name||'Мир',
    card('<b>'+esc(r.name)+'</b>'+hint(r.stamp+' · '+source(r)+' · '+size(details.size))+
     hint(model.version+' · '+fmt(model.fields.cash.value)+' ньюбаксов')+
     hint('Участков · '+model.plots.length+' · объектов '+fmt(model.actors.length))+
     '<details class="fingerprint"><summary>SHA-256 файла</summary><small>'+esc(details.sha256)+'</small></details>')+
    (model.warnings.length?warn('Некоторые блоки не прочитаны. Восстановление отключено. '+model.warnings.join(' ')):'')+
    (canRestore?big('restore','Проверить восстановление','undo',id):'')+
    log(line('copy','Открыть копию','Редактирование с экспортом в новый файл','folder',id)+
     line('backupExport','Экспортировать','Сохранить исходный ZIP через Android','save',id)+
     (!r.local?line('backupProtect','Сохранить в редакторе','Оставить независимую копию','shield',id):'')+
     line('backupDelete','Удалить эту копию','Только выбранное место хранения','trash',id,'','danger'))+
    btn('backupBack','К списку','tone'))
  })
 }
 function restore(id){
  const r=find(id);
  return task('Сверяю мир и резервную копию…',()=>{
   const preview=call('restorePreview',id),model=R.read(R.un64(preview.payload));
   if(model.warnings.length||r.name!==preview.name)throw Error('Копия не прошла проверку. Обнови список.');
   ask('Восстановить копию?',card('<h3>'+esc(model.name)+'</h3>'+hint(preview.name+' · '+preview.stamp)+hint(model.version+' · '+fmt(model.fields.cash.value)+' ньюбаксов'))+
    hint('Полностью закрой игру. Выбранная копия останется доступной.')+
    (preview.exists?warn('Текущий мир будет скопирован перед заменой в редактор и папку Backup.'):hint('Мир отсутствует. Файл вернётся под исходным именем. Профиль игры не изменится.')),
    'Восстановить',()=>task('Восстанавливаю мир…',()=>{
     const result=call('restore',preview.token);
     worlds=null;catalog=null;render();
     toast(result.replaced?'Мир восстановлен. Предыдущая версия сохранена в копиях.':'Мир восстановлен под прежним именем.');
     setTimeout(scan,100)
    }))
  })
 }
 function action(a,id){
  switch(a){
   case 'backupTab':tab=id;pageIndex=0;return show();
   case 'backupBack':return show();
   case 'backupRefresh':return open(false);
   case 'backupPage':pageIndex+=+id;return rows(false);
   case 'backupInfo':return info(id);
   case 'backupExport':return task('Экспортирую копию…',()=>call('copyExport',id));
   case 'backupProtect':return task('Проверяю копию…',()=>{
    call('copyProtect',id);tab='private';query='';catalog=call('copies');show();toast('Копия сохранена в редакторе.')
   });
   case 'backupDelete':{
    const r=find(id);
    return ask('Удалить одну копию?',card('<b>'+esc(r.name)+'</b>'+hint(r.stamp+' · '+source(r)))+
     warn('Отменить удаление нельзя. Перед удалением ценной копии экспортируй её. Остальные файлы останутся на месте.'),
     'Удалить',()=>task('Сверяю выбранную копию…',()=>{
      call('copyDelete',id);catalog=call('copies');show();toast('Выбранная копия удалена.')
     }),true)
   }
   case 'backupFolder':return ask('Скопировать всю папку?',hint('Закрой игру. Миры, profile и settings будут скопированы в BackupPT_SAVES/pt_saves в общей памяти. Предыдущий снимок хранится отдельно.')+
    warn('В папке могут быть личные сведения. Не публикуй её.'),'Скопировать',()=>task('Копирую и сверяю папку…',()=>{
     call('folderBackup');toast('Папка скопирована и проверена.',5000)
    }));
   case 'backupNow':return task('Создаю две проверенные копии…',()=>{
    const result=call('checkpoint',session.token);
    sheet('checkpoint','Копии готовы',hint('Сохранена версия, которая сейчас записана в игре. Черновик редактора остался без изменений.')+
     card('<b>'+esc(result.backup)+'</b>'+hint('Папка Backup и хранилище редактора'))+btn('close','Готово','tone'))
   })
  }
 }
 return {open,rows,action,restore}
})();
