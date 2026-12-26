package com.srmlmobile.saveeditor;

import android.content.Context;
import java.io.*;
import java.security.*;
import java.util.*;

/** A second, offline copy in the editor's own no-backup directory.
 * The file name authenticates neither sender nor owner. It binds the original
 * basename, length and all ZIP bytes for integrity checks and deduplication. */
final class BackupVault {
    static final int MAGIC=0x53524201; // SRB v1
    static final String EXT=".srmb";
    private final File root;

    BackupVault(Context context)throws IOException{
        File parent=context.getNoBackupFilesDir();
        if(parent==null)throw new IOException("Хранилище редактора недоступно");
        root=new File(parent.getCanonicalFile(),"world-copies");
        if(!(root.isDirectory()||root.mkdirs())||!root.getCanonicalFile().equals(root.getAbsoluteFile()))
            throw new IOException("Не удалось открыть хранилище редактора");
    }
    static final class Entry {
        final String key,originalName;
        final long stamp;
        final int length;
        private Entry(String k,String n,long t,int size){key=k;originalName=n;stamp=t;length=size;}
    }
    static final class Inventory {
        final List<Entry> items=new ArrayList<>();
        int damaged;
        long bytes;
    }
    private File file(String key)throws IOException{
        if(key==null||!key.matches("[a-f0-9]{64}"))throw new IOException("Неверный номер копии");
        File target=new File(root,key+EXT);
        if(!target.getCanonicalFile().equals(target.getAbsoluteFile()))throw new IOException("Недопустимый путь к копии");
        return target;
    }
    private static String safeName(String name)throws IOException{
        WorldArchive.safeFilename(name);
        if(name.equalsIgnoreCase("profile")||name.equalsIgnoreCase("settings"))throw new IOException("Служебное имя");
        return name;
    }
    private static byte[] header(String name,int length)throws IOException{
        ByteArrayOutputStream b=new ByteArrayOutputStream();
        try(DataOutputStream out=new DataOutputStream(b)){
            out.writeInt(MAGIC);out.writeUTF(safeName(name));out.writeInt(length);
        }
        return b.toByteArray();
    }
    static String fingerprint(byte[] head,byte[] raw)throws IOException{
        try{
            MessageDigest digest=MessageDigest.getInstance("SHA-256");
            digest.update(head);
            StringBuilder result=new StringBuilder(64);
            for(byte b:digest.digest(raw))result.append(Integer.toHexString((b&255)|256).substring(1));
            return result.toString();
        }catch(NoSuchAlgorithmException e){throw new IOException("Недоступен SHA-256",e);}
    }
    private static Entry index(File path,String key,DataInputStream in)throws IOException{
        if(in.readInt()!=MAGIC)throw new IOException("Неизвестный формат копии");
        String name=safeName(in.readUTF());
        int n=in.readInt();
        if(n<22||n>WorldArchive.LIMIT||path.length()!=header(name,n).length+n)throw new IOException("Повреждён размер копии");
        return new Entry(key,name,path.lastModified(),n);
    }
    private static Entry info(File path,String key)throws IOException{
        try(DataInputStream in=new DataInputStream(new FileInputStream(path))){return index(path,key,in);}
    }
    Inventory list()throws IOException{
        Inventory result=new Inventory();
        File[] entries=root.listFiles();
        if(entries==null)throw new IOException("Хранилище копий недоступно");
        for(File f:entries){
            String name=f.getName();
            if(!name.endsWith(EXT))continue;
            try{
                String key=name.substring(0,name.length()-EXT.length());
                Entry e=info(file(key),key);
                result.items.add(e);result.bytes+=e.length;
            }catch(IOException invalid){result.damaged++;}
        }
        Collections.sort(result.items,(a,b)->Long.compare(b.stamp,a.stamp));
        return result;
    }
    private static byte[] checked(File path,Entry expected)throws IOException{
        try(DataInputStream in=new DataInputStream(new BufferedInputStream(new FileInputStream(path)))){
            Entry e=index(path,expected.key,in);
            if(!e.originalName.equals(expected.originalName)||e.length!=expected.length)throw new IOException("Копия изменилась");
            byte[] raw=new byte[e.length];
            in.readFully(raw);
            if(in.read()!=-1||!fingerprint(header(e.originalName,e.length),raw).equals(e.key))
                throw new IOException("Контрольная сумма копии не совпала. Восстановление отменено.");
            return raw;
        }
    }
    byte[] read(Entry e)throws IOException{return checked(file(e.key),e);}

    // Publication is atomic within this app's private directory. No purge on
    // storage pressure. Never replace a damaged or different existing file.
    Entry put(String name,byte[] raw,File cache)throws IOException{
        new WorldArchive(raw,cache);
        byte[] head=header(name,raw.length);
        String key=fingerprint(head,raw);
        File dest=file(key);
        synchronized(BackupVault.class){
            if(!dest.exists()){
                File tmp=File.createTempFile("saving-",".part",root);
                try{
                    try(FileOutputStream out=new FileOutputStream(tmp)){
                        out.write(head);out.write(raw);out.getFD().sync();
                    }
                    Entry expected=new Entry(key,name,0,raw.length);
                    if(!Arrays.equals(checked(tmp,expected),raw)||dest.exists()||!tmp.renameTo(dest))
                        throw new IOException("Копия редактора не сохранена. Проверь свободное место.");
                }finally{if(tmp.exists()&&!tmp.delete())tmp.deleteOnExit();}
            }
            Entry e=info(dest,key);
            if(!name.equals(e.originalName)||!Arrays.equals(read(e),raw))throw new IOException("Копия редактора не прошла проверку");
            return e;
        }
    }
    void delete(Entry e,byte[] expected)throws IOException{
        synchronized(BackupVault.class){
            if(!Arrays.equals(read(e),expected))throw new IOException("Копия изменилась");
            if(!file(e.key).delete())throw new IOException("Не удалось удалить копию");
        }
    }
}
