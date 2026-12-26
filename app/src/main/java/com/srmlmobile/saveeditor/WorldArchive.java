package com.srmlmobile.saveeditor;

import java.io.*;
import java.util.*;
import java.util.zip.*;
import java.nio.charset.StandardCharsets;
import java.nio.ByteBuffer;

/** All paths in archives stay in memory. We never extract entries onto disk. */
public final class WorldArchive {
    public static final int LIMIT = 32 * 1024 * 1024;
    private static final String SAVE = "gamesave-sav";
    private final Map<String,byte[]> entries = new LinkedHashMap<>();
    private final Map<String,Long> times = new HashMap<>();
    private final Map<String,String> comments = new HashMap<>();
    private final Map<String,byte[]> extras = new HashMap<>();
    private final String comment;
    private final Set<String> stored = new HashSet<>();
    private final byte[] original;
    private final File cache;
    private final String uid, title, version;
    private final int moneyOffset,ranchOffset;
    private final Player player;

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
        if(name==null || name.trim().isEmpty() || name.getBytes(StandardCharsets.UTF_8).length>255 || name.equals(".") || name.equals("..")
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
                comment=in.getComment();
                if(in.size()<1 || in.size()>128)throw new IOException("Неподходящее количество записей ZIP");
                int left=LIMIT;
                Enumeration<? extends ZipEntry> all=in.entries();
                while(all.hasMoreElements()){
                    ZipEntry entry=all.nextElement();
                    String name=entry.getName();
                    if(name==null || name.isEmpty() || name.indexOf(0)>=0 || name.startsWith("/") || name.contains("\\") || Arrays.asList(name.split("/")).contains("..") || entries.containsKey(name))
                        throw new IOException("Небезопасное или повторяющееся имя в ZIP");
                    if(entry.getSize()<0 || entry.getSize()>left)throw new IOException("Слишком большой распакованный архив");
                    byte[] raw;
                    try(InputStream stream=in.getInputStream(entry)){raw=readLimit(stream,left);}
                    CRC32 crc=new CRC32();crc.update(raw);
                    if(raw.length!=entry.getSize() || crc.getValue()!=entry.getCrc())throw new IOException("Контрольная сумма ZIP не совпала: "+name);
                    entries.put(name,raw);times.put(name,entry.getTime());left-=raw.length;
                    if(entry.getComment()!=null)comments.put(name,entry.getComment());
                    if(entry.getExtra()!=null)extras.put(name,entry.getExtra());
                    if(entry.getMethod()==ZipEntry.STORED)stored.add(name);
                }
            }catch(ZipException e){throw new IOException("Ошибка формата ZIP: "+e.getMessage(),e);}
        }finally{if(!tmp.delete())tmp.deleteOnExit();}
        if(!entries.containsKey(SAVE))throw new IOException("В ZIP нет gamesave-sav");
        if(!valid(payload()))throw new IOException("Не распознан заголовок SRGAME v12 или конец сохранения");
        byte[] raw=payload();
        int[] cursor={13};
        uid=string(raw,cursor);title=string(raw,cursor);
        require(!uid.isEmpty() && uid.length()<=512 && title.length()<=512);
        byte[] summary=tag("SRGSUMM",4);
        require(matches(raw,cursor[0],summary));
        cursor[0]+=summary.length;
        version=string(raw,cursor);
        if(!"1.1.1103".equals(version))throw new IOException("Нужна версия мира 1.1.1103");
        moneyOffset=cursor[0]+8;
        int world=single(raw,"SRW",22),player=single(raw,"SRPL",14),ranch=single(raw,"SRRANCH",7);
        ranchOffset=ranch;
        require(moneyOffset+16<world && world+18<player && player+40<ranch && ranch+20<raw.length);
        this.player=new Player(raw,player,ranch);
    }
    private static boolean valid(byte[] b) {
        return b!=null && b.length>=128 && b[0]==6 && new String(b,1,6,StandardCharsets.US_ASCII).equals("SRGAME")
                && little(b,7)==12 && b[11]==0 && b[12]==48 && little(b,b.length-4)==0x40004000;
    }
    private static byte[] tag(String name,int version){
        byte[] t=new byte[name.length()+7];t[0]=(byte)name.length();
        System.arraycopy(name.getBytes(StandardCharsets.US_ASCII),0,t,1,name.length());
        t[1+name.length()]=(byte)version;t[t.length-1]=48;
        return t;
    }
    private static boolean matches(byte[] data,int at,byte[] tag){
        if(at<0 || at>data.length-tag.length)return false;
        for(int i=0;i<tag.length;i++)if(data[at+i]!=tag[i])return false;
        return true;
    }
    private static int single(byte[] data,String name,int version)throws IOException{
        byte[] marker=tag(name,version);int at=-1;
        for(int i=0;i<=data.length-marker.length;i++)if(data[i]==marker[0]&&matches(data,i,marker)){
            require(at<0);at=i;
        }
        require(at>=0);return at;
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
    private static String string(byte[] b,int[] at)throws IOException{
        int n=stringLength(b,at);
        require(n<=2048);
        String s=StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(b,at[0],n)).toString();
        at[0]+=n;return s;
    }
    public String label(){return title;}
    public String version(){return version;}
    public String uid(){return uid;}
    public Player player(){return player;}
    /** Walk SRPL v14 and its modes, including nested slot data, without scanning
     * for the largest group of SRAD tags. The first mode need not be the pack. */
    public static final class Player{
        private final byte[] b;
        private int p;
        private final int limit;
        public final int start;
        public int zee=-1;
        public final List<Integer> slots=new ArrayList<>();
        private final List<Integer> emotionCounts=new ArrayList<>();
        private int take(int n)throws IOException{int pos=p;require(n>=0 && n<=limit-p);p+=n;return pos;}
        private int i()throws IOException{return little(b,take(4));}
        private int count(int max)throws IOException{int n=i();require(n>=0 && n<=max);return n;}
        private void expect(byte[] t)throws IOException{require(matches(b,take(t.length),t));}
        private void end()throws IOException{expect(new byte[]{0,64});}
        private void pair()throws IOException{expect(new byte[]{0,32});}
        private void skipString()throws IOException{int[] at={p};int n=stringLength(b,at);p=at[0];take(n);}
        private void flag()throws IOException{int v=b[take(1)];require(v==0||v==1);}
        private Player(byte[] data,int pos,int ranch)throws IOException{
            b=data;p=pos;limit=ranch;
            expect(tag("SRPL",14));start=p;
            take(24);skipString();take(8);
            for(int j=0;j<2;j++){
                expect(tag("SRV3",2));
                for(int k=0;k<3;k++)require(Float.isFinite(Float.intBitsToFloat(i())));
                end();
            }
            take(count(128)*4);
            int modes=count(16);boolean found=false;
            for(int m=0;m<modes;m++){
                int mode=i(),size=count(32);
                if(mode==0){require(!found&&size>=4);found=true;}
                for(int k=0;k<size;k++){
                    expect(tag("SRAD",2));int slot=p;take(8);
                    expect(tag("SRSED",2));int n=count(64);take(n*8);end();end();
                    if(mode==0&&k<5){slots.add(slot);emotionCounts.add(n);}
                }
                pair();
            }
            require(found);
            // Optional player progress. If its layout differs, expose no 7Zee field.
            try{
                for(int n=count(3000);n>0;n--){expect(tag("SRMAIL",2));take(4);skipString();flag();end();}
                take(count(20000)*4);
                for(int n=count(3000);n>0;n--){take(4);flag();take(8);pair();}
                int candidate=-1;
                for(int n=count(20000);n>0;n--){
                    int key=i(),at=p,value=i();pair();
                    if(key==3000){require(candidate<0&&value>=0&&value<=28);candidate=at;}
                }
                zee=candidate;
            }catch(IOException ignored){zee=-1;}
        }
    }
    /** Independent native guard for writes from either UI. Unknown sections can
     * still be opened for inspection. No model is reconstructed from scratch. */
    private static final class Layout {
        private final byte[] b;
        private int p;
        private final List<String> plots=new ArrayList<>(),doors=new ArrayList<>();
        private final List<Integer> groups=new ArrayList<>();
        private final List<Long> actors=new ArrayList<>();
        private int take(int n)throws IOException{int old=p;require(n>=0&&p>=0&&p<=b.length-n);p+=n;return old;}
        private int number()throws IOException{return little(b,take(4));}
        private int count(int max)throws IOException{int n=number();require(n>=0&&n<=max);return n;}
        private void expect(byte[] t)throws IOException{require(matches(b,take(t.length),t));}
        private void end()throws IOException{expect(new byte[]{0,64});}
        private void pair()throws IOException{expect(new byte[]{0,32});}
        private String id(String prefix)throws IOException{
            int[] at={p};String name=string(b,at);p=at[0];
            require(name.matches(prefix+"[0-9]{1,20}"));return name;
        }
        private int find(byte[] t)throws IOException{
            for(int j=p;j<=b.length-t.length;j++)if(b[j]==t[0]&&matches(b,j,t))return j;
            throw new IOException("Отсутствует блок объектов");
        }
        private void vector()throws IOException{
            expect(tag("SRV3",2));
            for(int i=0;i<3;i++)require(Float.isFinite(Float.intBitsToFloat(number())));
            end();
        }
        Layout(byte[] raw,int ranch)throws IOException{
            b=raw;p=ranch;expect(tag("SRRANCH",7));
            int n=count(300);require(n>0);
            for(int j=0;j<n;j++){
                expect(tag("SRLP",8));take(32);
                groups.add(number());number(); // building type and attached resource
                plots.add(id("plot"));
                int upgrades=count(100);Set<Integer> upgradeIds=new HashSet<>();
                for(int u=0;u<upgrades;u++)require(upgradeIds.add(number()));
                int groupCount=count(100);groups.add(groupCount);Set<Integer> seen=new HashSet<>();
                for(int g=0;g<groupCount;g++){
                    int storage=number(),slots=count(128);require(seen.add(storage));
                    groups.add(storage);groups.add(slots);
                    for(int s=0;s<slots;s++){
                        expect(tag("SRAD",2));int item=number(),amount=number();
                        require(item>=0&&amount>=0&&((item==0)==(amount==0)));
                        expect(tag("SRSED",2));take(count(64)*8);end();end();
                    }
                    pair();
                }
                take(count(20000)*4);take(4);end();
            }
            require(new HashSet<>(plots).size()==plots.size());
            int d=count(200);
            for(int k=0;k<d;k++){doors.add(id("door"));number();pair();}
            require(new HashSet<>(doors).size()==doors.size());
            byte[] head=tag("SRAD",9);
            int first=find(head),stop=single(b,"SRPED",3)-2;
            require(first>=p+4&&stop>first&&matches(b,stop,new byte[]{0,16}));
            p=first-4;int total=count(100000);require(total>0&&total*120<=stop-first);
            Set<Integer> ids=new HashSet<>();
            for(int j=0;j<total;j++){
                expect(head);vector();vector();
                int id=number();require(id>0&&number()==0&&ids.add(id));number();
                expect(tag("SRSED",2));take(8*count(100));end();
                int next=j+1==total?stop:find(head);
                require(next>=p+6&&next<=stop);
                p=next-6;int region=number();end();
                actors.add(((long)region<<32)|(id&0xffffffffL));
            }
            require(p==stop);
        }
        boolean matchesLayout(Layout other){
            return plots.equals(other.plots)&&doors.equals(other.doors)&&groups.equals(other.groups)&&actors.equals(other.actors);
        }
    }
    private Layout layout()throws IOException{
        try{return new Layout(payload(),ranchOffset);}
        catch(IOException e){throw new IOException("Не удалось проверить участки, хранилища или объекты мира. Запись запрещена.",e);}
    }
    public void verifyStructure()throws IOException{layout();}
    public void verifyEdit(WorldArchive next)throws IOException{
        if(!sameWorld(next)||!layout().matchesLayout(next.layout()))
            throw new IOException("Изменились мир, список участков, группы хранилищ или номера объектов");
        if(!new ArrayList<>(entries.keySet()).equals(new ArrayList<>(next.entries.keySet())))
            throw new IOException("Изменился состав ZIP");
        for(String key:entries.keySet())if(!SAVE.equals(key))require(Arrays.equals(entries.get(key),next.entries.get(key)));
    }
    public boolean sameWorld(WorldArchive other){
        return other!=null&&uid.equals(other.uid)&&version.equals(other.version)&&title.equals(other.title);
    }
    public void syncClassicMoney(byte[] next,int offset)throws IOException{
        byte[] prev=payload();
        require(prev.length==next.length && offset==player.start+12);
        if(little(prev,moneyOffset)==little(prev,offset))System.arraycopy(next,offset,next,moneyOffset,4);
        else if(little(prev,offset)!=little(next,offset))throw new IOException("Сумма в сводке отличается от данных игрока");
    }
    public byte[] repackClassic(byte[] next)throws IOException{
        syncClassicMoney(next,player.start+12);
        byte[] raw=payload();
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        int cursor=0;
        for(int i=0;i<player.slots.size();i++){
            int at=player.slots.get(i),n=player.emotionCounts.get(i);
            if(little(raw,at)==little(next,at)||n==0)continue;
            int count=at+8+tag("SRSED",2).length;
            out.write(next,cursor,count-cursor);out.write(new byte[4]);
            cursor=count+4+n*8;
        }
        out.write(next,cursor,next.length-cursor);
        byte[] edited=repackVerified(out.toByteArray());
        Player check=new WorldArchive(edited,cache).player();
        require(player.slots.size()==check.slots.size());
        for(int i=0;i<player.slots.size();i++){
            for(int off:new int[]{0,4})require(little(next,player.slots.get(i)+off)==little(check.b,check.slots.get(i)+off));
        }
        return edited;
    }
    public byte[] repackVerified(byte[] next)throws IOException{
        byte[] zip=repack(next);
        if(zip!=original)verifyEdit(new WorldArchive(zip,cache));
        return zip;
    }
    /** ZIP codec only. App callers use repackVerified before exporting an edit. */
    byte[] repack(byte[] next)throws IOException{
        require(valid(next));
        byte[] prev=payload();
        if(Arrays.equals(next,prev))return original;
        int[] at={13};int uidSize=stringLength(prev,at);int header=at[0]+uidSize;
        require(header<prev.length && header<next.length);
        for(int j=0;j<header;j++)require(prev[j]==next[j]);
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        try(ZipOutputStream zip=new ZipOutputStream(out)) {
            if(comment!=null)zip.setComment(comment);
            for(Map.Entry<String,byte[]> item:entries.entrySet()){
                String key=item.getKey();
                ZipEntry entry=new ZipEntry(key);
                if(times.get(key)>=0)entry.setTime(times.get(key));
                if(comments.containsKey(key))entry.setComment(comments.get(key));
                if(extras.containsKey(key))entry.setExtra(extras.get(key));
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
        require(sameWorld(check));
        require(new ArrayList<>(check.entries.keySet()).equals(new ArrayList<>(entries.keySet())));
        require(Objects.equals(check.comment,comment)&&check.comments.equals(comments)&&check.stored.equals(stored));
        for(String key:entries.keySet())require(Arrays.equals(SAVE.equals(key)?next:entries.get(key),check.entries.get(key)));
        return result;
    }
}
