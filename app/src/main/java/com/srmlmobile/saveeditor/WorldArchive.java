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

    static byte[] readLimit(InputStream in, int max) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] chunk = new byte[16384];
        for (int n; (n=in.read(chunk))!=-1;) {
            if (n > max-out.size()) throw new IOException("Слишком большой файл");
            out.write(chunk,0,n);
        }
        return out.toByteArray();
    }
    private static void require(boolean valid) throws IOException {
        if (!valid) throw new IOException("Неподдерживаемый или повреждённый архив");
    }
    private static int little(byte[] b,int at) {
        return (b[at]&255) | ((b[at+1]&255)<<8) | ((b[at+2]&255)<<16) | (b[at+3]<<24);
    }
    public WorldArchive(byte[] zip) throws IOException {
        require(zip!=null && zip.length<=LIMIT && zip.length>=22);
        int e=zip.length-22;
        while(e>=0 && e>=zip.length-65557 && (little(zip,e)!=0x06054b50 ||
                e+22+(zip[e+20]&255)+(zip[e+21]&255)*256!=zip.length)) e--;
        require(e>=0 && e>=zip.length-65557 && little(zip,e+4)==0);
        int count=(zip[e+10]&255)+(zip[e+11]&255)*256;
        require(count>0 && count<=128 && little(zip,e+16)>=0 && little(zip,e+12)>0 &&
                (long)little(zip,e+16)+little(zip,e+12)==e);
        original=zip;
        try(ZipInputStream in=new ZipInputStream(new ByteArrayInputStream(zip))) {
            int left=LIMIT;
            for(ZipEntry entry;(entry=in.getNextEntry())!=null;) {
                String name=entry.getName();
                require(name!=null && !name.startsWith("/") && !name.contains("\\") && !Arrays.asList(name.split("/")).contains("..")
                        && !entries.containsKey(name) && entries.size()<count);
                byte[] raw=readLimit(in,left);
                in.closeEntry();
                entries.put(name,raw);
                times.put(name,entry.getTime());
                left-=raw.length;
                if(entry.getMethod()==ZipEntry.STORED)stored.add(name);
            }
        }
        require(entries.size()==count && valid(payload()));
    }
    private static boolean valid(byte[] b) {
        return b!=null && b.length>=128 && b[0]==6 && new String(b,1,6,StandardCharsets.US_ASCII).equals("SRGAME")
                && little(b,7)==12 && b[11]==0 && b[12]==48 && b[b.length-2]==0 && b[b.length-1]==64;
    }
    public byte[] payload(){return entries.get(SAVE);}
    public byte[] bytes(){return original;}
    public String label(){
        byte[] b=payload();
        int at=14+(b[13]&255);
        if(at>=b.length)return "";
        int n=b[at]&255;
        if(n>0 && n<128 && at+1+n<=b.length)return new String(b,at+1,n,StandardCharsets.UTF_8);
        return "";
    }
    public byte[] repack(byte[] next)throws IOException{
        require(valid(next));
        byte[] prev=payload();
        if(Arrays.equals(next,prev))return original;
        int header=14+(prev[13]&255);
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
        WorldArchive check=new WorldArchive(result);
        require(check.entries.keySet().equals(entries.keySet()));
        for(String key:entries.keySet())require(Arrays.equals(SAVE.equals(key)?next:entries.get(key),check.entries.get(key)));
        return result;
    }
}
