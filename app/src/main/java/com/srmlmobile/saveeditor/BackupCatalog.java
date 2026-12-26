package com.srmlmobile.saveeditor;

import android.content.Context;
import java.io.*;
import java.text.SimpleDateFormat;
import java.util.*;

/** One snapshot of the two backup locations. Tokens, never shell paths, cross the WebView bridge. */
final class BackupCatalog {
    private static final String PATTERN="dd.MM.yyyy HH-mm";
    private final Context context;
    private final Map<String,Item> items=new LinkedHashMap<>();
    private BackupVault vault;
    long privateBytes;
    int damaged;
    String gameError,privateError;

    static final class Item {
        final String id=UUID.randomUUID().toString();
        final BackupVault.Entry local;
        final ShizukuFileAccess.BackupItem game;
        final String name,stamp;
        final long time;
        private String expected;
        Item(BackupVault.Entry e){
            local=e;game=null;name=e.originalName;time=e.stamp;
            stamp=new SimpleDateFormat(PATTERN,Locale.ROOT).format(new Date(time));
        }
        Item(ShizukuFileAccess.BackupItem b)throws Exception{
            game=b;local=null;name=b.originalName;stamp=b.stamp;
            time=new SimpleDateFormat(PATTERN,Locale.ROOT).parse(stamp).getTime();
        }
        boolean internal(){return local!=null;}
        String checksum(){return expected;}
    }

    BackupCatalog(Context c){context=c;}
    List<Item> refresh(boolean online){
        items.clear();gameError=null;privateError=null;privateBytes=0;damaged=0;
        try{
            vault=new BackupVault(context);
            BackupVault.Inventory inventory=vault.list();
            privateBytes=inventory.bytes;damaged=inventory.damaged;
            for(BackupVault.Entry e:inventory.items){Item i=new Item(e);items.put(i.id,i);}
        }catch(Exception e){privateError="Копии редактора недоступны. "+e.getMessage();}
        if(online)try{
            for(ShizukuFileAccess.BackupItem b:ShizukuFileAccess.listBackups()){
                Item i=new Item(b);items.put(i.id,i);
            }
        }catch(Exception e){gameError="Папка Backup недоступна. "+e.getMessage();}
        List<Item> rows=new ArrayList<>(items.values());
        Collections.sort(rows,(a,b)->Long.compare(b.time,a.time));
        return rows;
    }
    Item resolve(String id,boolean online)throws IOException{
        Item item=items.get(id);
        if(item==null)throw new IOException("Список копий изменился. Открой его заново.");
        if(!online&&!item.internal())throw new IOException("Подключи Shizuku для доступа к папке игры");
        return item;
    }
    private void known(Item i)throws IOException{
        if(i==null||items.get(i.id)!=i)throw new IOException("Открой список копий заново");
    }
    private static String hash(byte[] raw)throws IOException{
        return BackupVault.fingerprint(new byte[0],raw);
    }
    private byte[] raw(Item i)throws Exception{
        known(i);
        return i.internal()?vault.read(i.local):ShizukuFileAccess.read(i.game.path);
    }
    WorldArchive inspect(Item i)throws Exception{
        i.expected=null;
        byte[] bytes=raw(i);
        WorldArchive a=new WorldArchive(bytes,context.getCacheDir());
        i.expected=hash(bytes);
        return a;
    }
    private static void match(Item i,byte[] data)throws IOException{
        if(i.expected==null||!i.expected.equals(hash(data)))
            throw new IOException("Копия изменилась или не проверена. Открой её заново.");
    }
    byte[] read(Item i)throws Exception{
        byte[] bytes=raw(i);match(i,bytes);return bytes;
    }
    void protect(Item i)throws Exception{
        if(i.internal())throw new IOException("Уже хранится в редакторе");
        new BackupVault(context).put(i.name,read(i),context.getCacheDir());
    }
    ShizukuFileAccess.Recovery preview(Item i)throws Exception{
        known(i);
        ShizukuFileAccess.Recovery plan=i.internal()?ShizukuFileAccess.previewPrivate(i.local,context):
            ShizukuFileAccess.previewRestore(i.game.path,context);
        match(i,plan.copy);
        return plan;
    }
    void delete(Item i)throws Exception{
        byte[] bytes=read(i);
        if(i.internal())vault.delete(i.local,bytes);
        else ShizukuFileAccess.deleteBackup(i.game.path,bytes);
        items.remove(i.id);
    }
}
