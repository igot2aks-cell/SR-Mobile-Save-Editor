package com.srmlmobile.saveeditor;
import java.io.*;
import java.util.*;
import java.util.zip.*;
import java.nio.file.*;
public class ArchiveCheck {
 static void check(boolean b){if(!b)throw new AssertionError();}
 static void reject(byte[] bytes) throws Exception {
  try {new WorldArchive(bytes);throw new AssertionError("invalid archive accepted");}catch(IOException expected){}
 }
 static byte[] zip(byte[] raw,String extra)throws IOException{
  ByteArrayOutputStream stream=new ByteArrayOutputStream();
  try(ZipOutputStream zip=new ZipOutputStream(stream)){
   zip.setComment("ZIP SRML");
   zip.putNextEntry(new ZipEntry("gamesave-sav"));zip.write(raw);zip.closeEntry();
   ZipEntry e=new ZipEntry(extra);e.setComment("extra SRML");e.setExtra(new byte[]{14,43,2,0,9,7});
   zip.putNextEntry(e);zip.write(new byte[]{1,4,8});zip.closeEntry();
  }
  return stream.toByteArray();
 }
 public static void main(String[] args)throws Exception{
  check(args.length>0);
  for(String name:new String[]{"20261220223243-1-0","20261219220004-tzz-0","20261127004012--0","20261220223243-игра1-0","world.sav"})check(WorldArchive.safeFilename(name).equals(name));
  for(String name:new String[]{"../outside","a/b","a\\b","world.srml_editor_tmp","."}){
   try{WorldArchive.safeFilename(name);throw new AssertionError("bad basename accepted");}catch(IOException expected){}
  }
  System.out.println("PASS ordinary game filenames and path safety");
  for(String file:args){
   byte[] original=Files.readAllBytes(Paths.get(file));
   WorldArchive w=new WorldArchive(original);
   w.verifyStructure();
   check(!w.label().isEmpty());
   check(w.version().equals("1.1.1103")&&!w.uid().isEmpty());
   check(w.player().slots.size()==5);
   byte[] malformed=w.payload().clone();
   malformed[w.player().start-6]=13;
   reject(zip(malformed,"extra"));
   malformed=w.payload().clone();malformed[w.player().slots.get(0)-1]=0;
   reject(zip(malformed,"extra"));
   malformed=w.payload().clone();malformed[13+(malformed[13]&255)+2]^=1;
   try{w.repack(malformed);throw new AssertionError("different title");}catch(IOException expected){}
   malformed=w.payload().clone();malformed[14]^=1;
   try{w.repack(malformed);throw new AssertionError("different UID");}catch(IOException expected){}
   byte[] badCrc=original.clone();badCrc[badCrc.length/2]^=1;reject(badCrc);
   byte[] wrongVersion=w.payload().clone();
   int versionPos=new String(wrongVersion,java.nio.charset.StandardCharsets.ISO_8859_1).indexOf("1.1.1103");
   wrongVersion[versionPos+7]='4';reject(zip(wrongVersion,"extra"));
   check(Arrays.equals(w.repack(w.payload().clone()),original));
   byte[] changed=w.payload().clone();changed[changed.length/2]^=1;
   check(Arrays.equals(new WorldArchive(w.repack(changed)).payload(),changed));
   WorldArchive extra=new WorldArchive(zip(w.payload(),"metadata.dat"));
   check(Arrays.equals(new WorldArchive(extra.repack(changed)).payload(),changed));
   byte[] hp=w.payload().clone();hp[w.player().start]^=1;
   byte[] documented=extra.repackVerified(hp);
   File metadata=File.createTempFile("srml-meta-",".zip");
   try{
    Files.write(metadata.toPath(),documented);
    try(ZipFile check=new ZipFile(metadata)){
     check("ZIP SRML".equals(check.getComment()));
     ZipEntry note=check.getEntry("metadata.dat");check("extra SRML".equals(note.getComment()));
     check(Arrays.equals(note.getExtra(),new byte[]{14,43,2,0,9,7}));
    }
   }finally{metadata.delete();}
   String records=new String(w.payload(),java.nio.charset.StandardCharsets.ISO_8859_1);
   int plot=records.indexOf("SRLP")-1;
   int actor=records.indexOf("\004SRAD\t\0\0\0\0\060",plot);
   int second=records.indexOf("\004SRAD\t\0\0\0\0\060",actor+12);
   check(actor>plot&&second>actor);
   for(int pos:new int[]{plot+43,plot+52,actor+61,second-6}){
    byte[] damaged=w.payload().clone();damaged[pos]^=1;
    try{w.repackVerified(damaged);throw new AssertionError("structural change "+pos);}catch(IOException expected){}
   }
   try{w.verifyEdit(extra);throw new AssertionError("foreign ZIP entries");}catch(IOException expected){}
   reject(zip(w.payload(),"../outside"));
   reject(Arrays.copyOf(original,original.length-6));reject(new byte[64]);
   try{w.repack(new byte[255]);throw new AssertionError();}catch(IOException expected){}
   System.out.println("PASS archive "+file);
  }
 }
}
