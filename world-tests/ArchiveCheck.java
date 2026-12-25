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
   zip.putNextEntry(new ZipEntry("gamesave-sav"));zip.write(raw);zip.closeEntry();
   zip.putNextEntry(new ZipEntry(extra));zip.write(new byte[]{1,4,8});zip.closeEntry();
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
   check(!w.label().isEmpty());
   check(Arrays.equals(w.repack(w.payload().clone()),original));
   byte[] changed=w.payload().clone();changed[changed.length/2]^=1;
   check(Arrays.equals(new WorldArchive(w.repack(changed)).payload(),changed));
   WorldArchive extra=new WorldArchive(zip(w.payload(),"metadata.dat"));
   check(Arrays.equals(new WorldArchive(extra.repack(changed)).payload(),changed));
   reject(zip(w.payload(),"../outside"));
   reject(Arrays.copyOf(original,original.length-6));reject(new byte[64]);
   try{w.repack(new byte[255]);throw new AssertionError();}catch(IOException expected){}
   System.out.println("PASS archive "+file);
  }
 }
}
