package com.srmlmobile.saveeditor;

import java.io.*;
import java.util.*;
import java.util.zip.*;
import java.nio.charset.StandardCharsets;

/** All paths in archives stay in memory. We never extract entries onto disk. */
public final class WorldArchive {
    public static final int LIMIT = 32 * 1024 * 1024;
    private static final String SAVE = "gamesave-sav";
    private final Map<String,byte[]> entries = new LinkedHashMap<>();
    private final Map<String,Long> times = new HashMap<>();
    private final Set<String> stored = new HashSet<>();
    private final byte[] original;
    private final File cache;

    static byte[] readLimit(InputStream in, int max) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] chunk = new byte[16384];
        for (int n; (n=in.read(chunk))!=-1;) {
            if (n > max-out.size()) throw new IOException("Слишком большой файл");
            out.write(chunk,0,n);
        }
        return out.toByteArray();
    }
    /** Accept actual mobile IDs (timestamp-title-slot), imported IDs and other safe basenames. */
    static String safeFilename(String name)throws IOException{
        if(name==null || name.isEmpty() || name.length()>255 || name.equals(".") || name.equals("..")
                || name.indexOf('/')>=0 || name.indexOf((char)92)>=0 || name.endsWith(".srml_editor_tmp"))
            throw new IOException("Недопустимое имя файла");
        for(int i=0;i<name.length();i++)if(Character.isISOControl(name.charAt(i)))throw new IOException("Управляющий символ в имени файла");
        return name;
    }
    private static void require(boolean valid) throws IOException {
        if (!valid) throw new IOException("Неподдерживаемый или повреждённый архив");
    }
    private static int little(byte[] b,int at) {
        return (b[at]&255) | ((b[at+1]&255)<<8) | ((b[at+2]&255)<<16) | (b[at+3]<<24);
    }
    public WorldArchive(byte[] zip) throws IOException {this(zip,null);}
    public WorldArchive(byte[] zip,File cache) throws IOException {
        this.cache=cache;
        if(zip==null || zip.length<22 || zip.length>LIMIT)throw new IOException("Неподходящий размер ZIP");
        original=zip;
        // ZipFile reads central-directory sizes including legal data descriptors used by some writers.
        File tmp=File.createTempFile("srml-world-", ".zip",cache);
        try{
            try(FileOutputStream file=new FileOutputStream(tmp)){file.write(zip);}
            try(ZipFile in=new ZipFile(tmp)){
                if(in.size()<1 || in.size()>128)throw new IOException("Неподходящее количество записей ZIP");
                int left=LIMIT;
                Enumeration<? extends ZipEntry> all=in.entries();
                while(all.hasMoreElements()){
                    ZipEntry entry=all.nextElement();
                    String name=entry.getName();
                    if(name==null || name.startsWith("/") || name.contains("\\") || Arrays.asList(name.split("/")).contains("..") || entries.containsKey(name))
                        throw new IOException("Небезопасное или повторяющееся имя в ZIP");
                    if(entry.getSize()<0 || entry.getSize()>left)throw new IOException("Слишком большой распакованный архив");
                    byte[] raw;
                    try(InputStream stream=in.getInputStream(entry)){raw=readLimit(stream,left);}
                    CRC32 crc=new CRC32();crc.update(raw);
                    if(raw.length!=entry.getSize() || crc.getValue()!=entry.getCrc())throw new IOException("Контрольная сумма ZIP не совпала: "+name);
                    entries.put(name,raw);times.put(name,entry.getTime());left-=raw.length;
                    if(entry.getMethod()==ZipEntry.STORED)stored.add(name);
                }
            }catch(ZipException e){throw new IOException("Ошибка формата ZIP: "+e.getMessage(),e);}
        }finally{if(!tmp.delete())tmp.deleteOnExit();}
        if(!entries.containsKey(SAVE))throw new IOException("В ZIP нет gamesave-sav");
        if(!valid(payload()))throw new IOException("Не распознан заголовок SRGAME v12 или конец сохранения");
    }
    private static boolean valid(byte[] b) {
        return b!=null && b.length>=128 && b[0]==6 && new String(b,1,6,StandardCharsets.US_ASCII).equals("SRGAME")
                && little(b,7)==12 && b[11]==0 && b[12]==48 && b[b.length-2]==0 && b[b.length-1]==64;
    }
    public byte[] payload(){return entries.get(SAVE);}
    public byte[] bytes(){return original;}
    private static int stringLength(byte[] b,int[] at)throws IOException{
        int size=0;
        for(int shift=0;shift<=21;shift+=7){
            if(at[0]>=b.length)throw new IOException("Обрезанная строка");
            int c=b[at[0]++]&255;size|=(c&127)<<shift;
            if((c&128)==0){if(size>b.length-at[0])throw new IOException("Обрезанная строка");return size;}
        }
        throw new IOException("Слишком длинная строка");
    }
    public String label(){
        byte[] b=payload();int[] at={13};
        try{
            int uidSize=stringLength(b,at);at[0]+=uidSize;
            int n=stringLength(b,at);
            return new String(b,at[0],n,StandardCharsets.UTF_8);
        }catch(IOException e){return "";}
    }
    public byte[] repack(byte[] next)throws IOException{
        require(valid(next));
        byte[] prev=payload();
        if(Arrays.equals(next,prev))return original;
        int[] at={13};int uidSize=stringLength(prev,at);int header=at[0]+uidSize;
        require(header<prev.length && header<next.length);
        for(int j=0;j<header;j++)require(prev[j]==next[j]);
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        try(ZipOutputStream zip=new ZipOutputStream(out)) {
            for(Map.Entry<String,byte[]> item:entries.entrySet()){
                String key=item.getKey();
                ZipEntry entry=new ZipEntry(key);
                if(times.get(key)>=0)entry.setTime(times.get(key));
                byte[] data=SAVE.equals(key)?next:item.getValue();
                if(stored.contains(key)){
                    CRC32 crc=new CRC32();crc.update(data);
                    entry.setMethod(ZipEntry.STORED);entry.setSize(data.length);
                    entry.setCompressedSize(data.length);entry.setCrc(crc.getValue());
                }
                zip.putNextEntry(entry);zip.write(data);zip.closeEntry();
            }
        }
        byte[] result=out.toByteArray();
        WorldArchive check=new WorldArchive(result,cache);
        require(check.entries.keySet().equals(entries.keySet()));
        for(String key:entries.keySet())require(Arrays.equals(SAVE.equals(key)?next:entries.get(key),check.entries.get(key)));
        return result;
    }
}
