package com.srmlmobile.saveeditor;

import android.content.Context;
import java.io.*;
import java.text.SimpleDateFormat;
import java.util.*;
import rikka.shizuku.Shizuku;

/** File transport shared by the World editor and the legacy Android screens. */
public final class ShizukuFileAccess {
 public static final String SAVE_DIR="/storage/emulated/0/Android/Data/com.playdigious.slimerancher/files/pt_saves";
 public static final String BACKUP_DIR="/storage/emulated/0/Android/Data/com.playdigious.slimerancher/files/Backup";
 public static final String PT_SAVES_BACKUP_ROOT="/storage/emulated/0/BackupPT_SAVES";
 public static final String PT_SAVES_BACKUP_DIR=PT_SAVES_BACKUP_ROOT+"/pt_saves";
 private static final String STAMP_PATTERN="dd.MM.yyyy HH-mm";
 private static final String TEMP=".srml_editor_tmp";
 private static Process sh(String c)throws Exception{
  java.lang.reflect.Method method=Shizuku.class.getDeclaredMethod("newProcess",String[].class,String[].class,String.class);
  method.setAccessible(true);
  return (Process)method.invoke(null,new String[]{"sh","-c",c},null,null);
 }
 private static String q(String s){return "'"+s.replace("'","'\\''")+"'";}
 private static int run(String c)throws Exception{
  Process p=sh(c);try{return p.waitFor();}finally{p.destroy();}
 }
 private static boolean exists(String path)throws Exception{
  int status=run("if test -L "+q(path)+"; then exit 2; elif test -f "+q(path)+"; then exit 0; elif test -e "+q(path)+"; then exit 2; else exit 1; fi");
  if(status>1 || status<0)throw new IOException("Ожидался обычный файл");
  return status==0;
 }
 private static void ensureDir(String dir)throws Exception{
  if(run("mkdir -p "+q(dir)+" && test -d "+q(dir)+" && ! test -L "+q(dir)+" && test -w "+q(dir))!=0)
   throw new IOException("Не удалось создать или открыть папку "+dir);
 }
 public static void ensureBackup()throws Exception{ensureDir(BACKUP_DIR);}
 public static synchronized void backupPtSaves()throws Exception{
  if(run("test -d "+q(SAVE_DIR))!=0)throw new IOException("Исходная папка pt_saves не найдена: "+SAVE_DIR);
  ensureDir(PT_SAVES_BACKUP_ROOT);
  String suffix=new SimpleDateFormat("yyyyMMdd_HHmmss",Locale.ROOT).format(new Date())+"_"+UUID.randomUUID();
  String pending=PT_SAVES_BACKUP_ROOT+"/pt_saves.pending_"+suffix;
  String previous=PT_SAVES_BACKUP_ROOT+"/pt_saves.previous_"+suffix;
  if(run("cp -a -- "+q(SAVE_DIR)+" "+q(pending)+" && diff -qr -- "+q(SAVE_DIR)+" "+q(pending)+" >/dev/null")!=0)
   throw new IOException("Копия pt_saves не прошла проверку. Исходные данные не изменены.");
  if(run("if test -d "+q(PT_SAVES_BACKUP_DIR)+"; then mv -- "+q(PT_SAVES_BACKUP_DIR)+" "+q(previous)+"; fi && mv -- "+q(pending)+" "+q(PT_SAVES_BACKUP_DIR))!=0)
   throw new IOException("Не удалось завершить сохранение pt_saves. Исходная папка игры не изменена.");
  if(run("diff -qr -- "+q(SAVE_DIR)+" "+q(PT_SAVES_BACKUP_DIR)+" >/dev/null")!=0)
   throw new IOException("Финальная проверка BackupPT_SAVES не пройдена. Исходные данные игры сохранены.");
 }
 public static List<String> listSaves()throws Exception{
  List<String> files=listFiles(SAVE_DIR);
  files.removeIf(s->s.endsWith(TEMP));
  return files;
 }
 private static List<String> listFiles(String dir)throws Exception{
  Process p=sh("find "+q(dir)+" -maxdepth 1 -type f -print0 2>/dev/null");
  try{
   byte[] names;
   try(InputStream i=p.getInputStream()){names=WorldArchive.readLimit(i,4*1024*1024);}
   if(p.waitFor()!=0)throw new IOException("Не удалось прочитать папку: "+dir);
   List<String> r=new ArrayList<>();
   for(String path:new String(names,"UTF-8").split("\u0000")){
    if(path.isEmpty())continue;
    if(!path.startsWith(dir+"/") || path.substring(dir.length()+1).contains("/"))throw new IOException("Недопустимый путь");
    r.add(path);
   }
   Collections.sort(r);return r;
  }finally{p.destroy();}
 }
 public static byte[] read(String path)throws Exception{
  Process p=sh("test -f "+q(path)+" && ! test -L "+q(path)+" && cat -- "+q(path));
  try{
   byte[] data;
   try(InputStream in=p.getInputStream()){data=WorldArchive.readLimit(in,WorldArchive.LIMIT);}
   if(p.waitFor()!=0)throw new IOException("Не удалось прочитать файл: "+path);
   return data;
  }finally{p.destroy();}
 }
 private static String worldName(String path)throws IOException{
  if(!path.startsWith(SAVE_DIR+"/"))throw new IOException("Файл вне pt_saves");
  String name=WorldArchive.safeFilename(path.substring(SAVE_DIR.length()+1));
  if(name.equalsIgnoreCase("profile")||name.equalsIgnoreCase("settings"))throw new IOException("Служебный файл игры");
  return name;
 }
 private static void unchanged(String source,byte[] before)throws Exception{
  if(!Arrays.equals(before,read(source)))
   throw new IOException("Файл изменился. Открой свежую версию. Запись отменена.");
 }
 private static String uniqueBackupPath(String name)throws Exception{
  String base=BACKUP_DIR+"/"+name+" ("+new SimpleDateFormat(STAMP_PATTERN,Locale.ROOT).format(new Date())+")";
  if(!exists(base))return base;
  for(int n=2;n<10000;n++){String p=base+" ["+n+"]";if(!exists(p))return p;}
  throw new IOException("Не удалось подобрать уникальное имя резервной копии");
 }
 private static synchronized String backupVerified(String source,byte[] before,Context c)throws Exception{
  String originalName=worldName(source);
  unchanged(source,before);
  // Keep the original ZIP independently of the game's package and backup folder.
  // Stale input is never saved as that world's current revision.
  new BackupVault(c).put(originalName,before,c.getCacheDir());
  ensureBackup();
  String dest=uniqueBackupPath(originalName);
  String pending=BACKUP_DIR+"/."+UUID.randomUUID()+TEMP;
  try{
   if(run("cp -p -- "+q(source)+" "+q(pending)+" && cmp -s -- "+q(source)+" "+q(pending))!=0)
    throw new IOException("Копия не прошла побайтовую проверку. Проверь свободное место.");
   unchanged(pending,before);
   if(run("! test -e "+q(dest)+" && mv -n -- "+q(pending)+" "+q(dest)+" && ! test -e "+q(pending))!=0)
    throw new IOException("Не удалось сохранить резервную копию. Запись отменена.");
   unchanged(dest,before);
   return dest;
  }finally{cleanupTemp(pending);}
 }
 private static void cleanupTemp(String path){
  try{if(path.endsWith(TEMP))run("rm -f -- "+q(path));}catch(Exception ignored){}
 }
 public static final class BackupItem{
  public final String path,originalName,stamp;
  BackupItem(String p,String n,String s){path=p;originalName=n;stamp=s;}
 }
 public static final class RestoreResult{
  public final String restoredName,conflictBackupPath;
  RestoreResult(String n,String b){restoredName=n;conflictBackupPath=b;}
  public boolean hadConflict(){return conflictBackupPath!=null;}
 }
 private static BackupItem backupItem(String path)throws IOException{
  if(!path.startsWith(BACKUP_DIR+"/"))throw new IOException("Файл вне Backup");
  String filename=WorldArchive.safeFilename(path.substring(BACKUP_DIR.length()+1));
  int close=filename.lastIndexOf(')'),open=filename.lastIndexOf(" (",close);
  if(open<=0 || close-open!=18)throw new IOException("Некорректное имя резервной копии");
  String stamp=filename.substring(open+2,close),suffix=filename.substring(close+1);
  try{
   SimpleDateFormat f=new SimpleDateFormat(STAMP_PATTERN,Locale.ROOT);f.setLenient(false);
   if(!stamp.equals(f.format(f.parse(stamp))))throw new IOException();
  }catch(Exception e){throw new IOException("Некорректная дата резервной копии");}
  if(!suffix.isEmpty()&&!suffix.matches(" \\[([2-9]|[1-9][0-9]+)\\]"))throw new IOException("Неверный номер резервной копии");
  String name=worldName(SAVE_DIR+"/"+filename.substring(0,open));
  return new BackupItem(path,name,stamp);
 }
 public static List<BackupItem> listBackups()throws Exception{
  ensureBackup();
  List<BackupItem> items=new ArrayList<>();
  for(String path:listFiles(BACKUP_DIR)){
   try{items.add(backupItem(path));}catch(IOException ignored){}
  }
  SimpleDateFormat fmt=new SimpleDateFormat(STAMP_PATTERN,Locale.ROOT);
  Collections.sort(items,(a,b)->{
   try{int d=fmt.parse(b.stamp).compareTo(fmt.parse(a.stamp));if(d!=0)return d;}
   catch(Exception ignored){}
   if(a.originalName.equals(b.originalName)&&a.path.length()!=b.path.length())return b.path.length()-a.path.length();
   return b.path.compareTo(a.path);
  });
  return items;
 }
 public static synchronized void deleteBackup(String backupPath,byte[] expected)throws Exception{
  backupItem(backupPath);
  unchanged(backupPath,expected);
  if(run("rm -- "+q(backupPath)+" && ! test -e "+q(backupPath))!=0)
   throw new IOException("Не удалось удалить выбранную копию");
 }
 public static final class Stage{
  public final File file;
  public final String target,backup;
  Stage(File f,String t,String b){file=f;target=t;backup=b;}
 }
 public static Stage stageForEditing(Context c,String path,boolean createBackup)throws Exception{
  worldName(path);
  byte[] data=read(path);
  new WorldArchive(data,c.getCacheDir());
  String backup=createBackup?backupVerified(path,data,c):null;
  File staged=File.createTempFile("editing_",".sav",c.getCacheDir());
  try{
   try(FileOutputStream out=new FileOutputStream(staged)){out.write(data);out.getFD().sync();}
   try(FileInputStream in=new FileInputStream(staged)){
    if(!Arrays.equals(data,WorldArchive.readLimit(in,WorldArchive.LIMIT)))throw new IOException("Ошибка проверки временной копии");
   }
   return new Stage(staged,path,backup);
  }catch(Exception e){staged.delete();throw e;}
 }
 public static Stage backupStage(Context c,String path)throws Exception{return stageForEditing(c,path,true);}
 public static synchronized String checkpoint(String path,byte[] before,Context c)throws Exception{
  worldName(path);
  return backupVerified(path,before,c);
 }
 public static synchronized String saveEdited(String path,byte[] before,byte[] edited,Context c)throws Exception{
  worldName(path);
  File cache=c.getCacheDir();
  WorldArchive base=new WorldArchive(before,cache),next=new WorldArchive(edited,cache);
  base.verifyEdit(next);
  String backup=backupVerified(path,before,c);
  writeAtomic(path,edited,before,backup);
  return backup;
 }
 /** Both source and target are fixed at preview time. A missing target must remain missing. */
 public static final class Recovery{
  public final BackupItem item;
  public final byte[] copy,previous;
  public final WorldArchive archive;
  private final BackupVault.Entry entry;
  private final Context context;
  private Recovery(BackupItem i,byte[] b,byte[] p,WorldArchive a,BackupVault.Entry e,Context c){
   item=i;copy=b;previous=p;archive=a;entry=e;context=c;
  }
 }
 public static Recovery previewRestore(String backupPath,Context c)throws Exception{
  BackupItem item=backupItem(backupPath);
  return recovery(item,read(item.path),null,c);
 }
 static Recovery previewPrivate(BackupVault.Entry entry,Context c)throws Exception{
  String stamp=new SimpleDateFormat(STAMP_PATTERN,Locale.ROOT).format(new Date(entry.stamp));
  BackupItem item=new BackupItem(null,entry.originalName,stamp);
  return recovery(item,new BackupVault(c).read(entry),entry,c);
 }
 private static Recovery recovery(BackupItem item,byte[] data,BackupVault.Entry entry,Context c)throws Exception{
  File cache=c.getCacheDir();
  WorldArchive archive=new WorldArchive(data,cache);
  archive.verifyStructure();
  String target=SAVE_DIR+"/"+item.originalName;
  worldName(target);
  byte[] previous=exists(target)?read(target):null;
  if(previous!=null && !archive.sameWorld(new WorldArchive(previous,cache)))
   throw new IOException("Под этим именем находится другой мир. Восстановление отменено.");
  return new Recovery(item,data,previous,archive,entry,c);
 }
 public static synchronized RestoreResult restoreBackup(Recovery plan)throws Exception{
  String target=SAVE_DIR+"/"+plan.item.originalName;
  worldName(target);
  if(plan.entry==null)unchanged(plan.item.path,plan.copy);
  else if(!Arrays.equals(plan.copy,new BackupVault(plan.context).read(plan.entry)))
   throw new IOException("Копия изменилась. Выбери её заново.");
  ensureDir(SAVE_DIR);
  String conflict=null;
  if(plan.previous!=null)conflict=backupVerified(target,plan.previous,plan.context);
  else if(exists(target))throw new IOException("В папке уже появился мир. Снова открой список копий.");
  writeAtomic(target,plan.copy,plan.previous,conflict);
  // A restore is repeatable. Only explicit single-copy deletion may remove a backup.
  return new RestoreResult(plan.item.originalName,conflict);
 }
 public static synchronized String writeNewConvertedSave(String saveName,byte[] data)throws Exception{
  if(saveName==null||!saveName.matches("\\d{14}--\\d+"))throw new IOException("Недопустимое имя конвертированного сохранения");
  new WorldArchive(data).verifyStructure();
  ensureDir(SAVE_DIR);
  String target=SAVE_DIR+"/"+saveName;
  if(exists(target))throw new IOException("Сохранение "+saveName+" уже существует. Существующий файл не изменён.");
  writeAtomic(target,data,null,null);
  return target;
 }
 private static void writeAtomic(String path,byte[] data,byte[] expected,String backup)throws Exception{
  worldName(path);
  String tmp=SAVE_DIR+"/."+UUID.randomUUID()+TEMP;
  try{
   Process p=sh("umask 077; set -C; cat > "+q(tmp));
   try{
    try(OutputStream out=p.getOutputStream()){out.write(data);out.flush();}
    if(p.waitFor()!=0)throw new IOException("Ошибка записи временного файла. Проверь свободное место.");
   }finally{p.destroy();}
   unchanged(tmp,data);
   String guard;
   if(expected!=null){
    if(backup==null)throw new IOException("Не создана резервная копия");
    unchanged(backup,expected);
    unchanged(path,expected);
    guard="! test -L "+q(path)+" && cmp -s -- "+q(path)+" "+q(backup)+" && mv -f -- ";
   }else{
    guard="! test -e "+q(path)+" && ! test -L "+q(path)+" && mv -n -- ";
   }
   // Check as close to rename(2) as the Shizuku shell transport allows.
   if(run("(sync "+q(tmp)+" 2>/dev/null || sync) && "+guard+q(tmp)+" "+q(path)+
       " && ! test -e "+q(tmp)+" && test -f "+q(path))!=0)
    throw new IOException("Не удалось заменить файл. Проверь, что игра закрыта, и заново открой список миров.");
   if(!Arrays.equals(data,read(path)))throw new IOException("Финальная проверка не пройдена. Резервная копия сохранена.");
  }finally{cleanupTemp(tmp);}
 }
 private ShizukuFileAccess(){}
}
