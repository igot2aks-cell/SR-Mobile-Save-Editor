package com.srmlmobile.saveeditor;
import java.io.*;
import java.util.*;
import java.nio.file.*;
import rikka.shizuku.Shizuku;
import static rikka.shizuku.Shizuku.file;
import static com.srmlmobile.saveeditor.ShizukuFileAccess.*;

public class StorageCheck {
    interface Operation {void run()throws Exception;}
    static void check(boolean b){if(!b)throw new AssertionError();}
    static void reject(Operation f)throws Exception{
        try{f.run();throw new AssertionError("Operation unexpectedly succeeded");}catch(Exception expected){}
    }
    static void expect(String path,byte[] content)throws Exception{
        check(Arrays.equals(Files.readAllBytes(file(path)),content));
    }
    static void put(String path,byte[] bytes){
        try{Files.write(file(path),bytes);}catch(IOException e){throw new UncheckedIOException(e);}
    }
    static void test(byte[] original)throws Exception{
        Path root=Files.createTempDirectory("srml-storage-");
        Shizuku.root=root;
        try{
            Files.createDirectories(file(SAVE_DIR));
            final String name="мир с пробелами и 'кавычкой' -0";
            String path=SAVE_DIR+"/"+name;
            File cache=root.toFile();
            android.content.Context context=new android.content.Context(cache);
            WorldArchive world=new WorldArchive(original,cache);
            WorldArchive.Player player=world.player();
            check(player.slots.size()==5);
            check(Arrays.equals(world.repackClassic(world.payload().clone()),original));
            byte[] data=world.payload().clone();
            data[player.start+12]^=1;
            byte[] edited=world.repackClassic(data);
            check(!Arrays.equals(original,edited)&&world.sameWorld(new WorldArchive(edited,cache)));
            byte[] altered=world.payload().clone();altered[14]^=1;
            byte[] foreign=ArchiveCheck.zip(altered,"extra");
            check(!world.sameWorld(new WorldArchive(foreign,cache)));
            put(path,original);
            put(SAVE_DIR+"/profile",new byte[]{4,1});
            put(SAVE_DIR+"/settings",new byte[]{6,7});
            check(listSaves().contains(path));
            reject(()->saveEdited(path,original,foreign,cache));
            reject(()->saveEdited(path,edited,original,cache));
            reject(()->saveEdited(SAVE_DIR+"/profile",original,edited,cache));
            reject(()->saveEdited(SAVE_DIR+"/../outside",original,edited,cache));
            check(listBackups().isEmpty());
            reject(()->checkpoint(path,foreign,cache));
            reject(()->checkpoint(path,edited,cache));
            String snapshot=checkpoint(path,original,cache);
            expect(snapshot,original);expect(path,original);
            check(listBackups().size()==1);
            for(String fail:new String[]{"backup","permission","disk","truncated","rename"}){
                Shizuku.fail=fail;
                reject(()->saveEdited(path,original,edited,cache));
                Shizuku.fail="";
                expect(path,original);
                check(Files.list(file(SAVE_DIR)).noneMatch(p->p.toString().endsWith(".srml_editor_tmp")));
            }
            Shizuku.beforeRename=()->put(path,foreign);
            reject(()->saveEdited(path,original,edited,cache));
            expect(path,foreign);
            put(path,original);
            String backup=saveEdited(path,original,edited,cache);
            expect(path,edited);expect(backup,original);
            Recovery stale=previewRestore(backup,cache);
            put(path,original);
            reject(()->restoreBackup(stale));
            expect(path,original);
            put(path,edited);
            Recovery plan=previewRestore(backup,cache);
            put(backup,foreign);
            reject(()->restoreBackup(plan));
            put(backup,original);
            RestoreResult restored=restoreBackup(previewRestore(backup,cache));
            expect(path,original);expect(backup,original);
            expect(restored.conflictBackupPath,edited);
            put(path,foreign);
            reject(()->previewRestore(backup,cache));
            expect(path,foreign);
            Files.delete(file(path));
            Recovery absent=previewRestore(backup,cache);
            check(absent.previous==null);
            Shizuku.beforeRename=()->put(path,foreign);
            reject(()->restoreBackup(absent));
            expect(path,foreign);
            Files.delete(file(path));
            check(!restoreBackup(previewRestore(backup,cache)).hadConflict());
            expect(backup,original);expect(path,original);
            Files.delete(file(path));
            restoreBackup(previewRestore(backup,cache));expect(backup,original);expect(path,original);
            Stage stage=stageForEditing(context,path,false);
            check(Arrays.equals(original,Files.readAllBytes(stage.file.toPath())));
            put(path,edited);
            reject(()->saveEdited(path,Files.readAllBytes(stage.file.toPath()),edited,cache));
            put(path,original);
            Shizuku.fail="post";
            reject(()->saveEdited(path,original,edited,cache));
            Shizuku.fail="";
            expect(path,edited);
            check(listBackups().size()>=4);
            backupPtSaves();backupPtSaves();
            expect(PT_SAVES_BACKUP_DIR+"/"+name,edited);
            expect(PT_SAVES_BACKUP_DIR+"/profile",new byte[]{4,1});
            expect(PT_SAVES_BACKUP_DIR+"/settings",new byte[]{6,7});
            String broken=BACKUP_DIR+"/bad (01.01.2026 10-10)";
            put(broken,Arrays.copyOf(original,original.length-12));
            reject(()->previewRestore(broken,cache));
            reject(()->deleteBackup(backup,edited));
            reject(()->deleteBackup(path,edited));
            deleteBackup(backup,original);
            check(!Files.exists(file(backup)));
            expect(path,edited);expect(restored.conflictBackupPath,edited);
            System.out.println("PASS "+original.length+" bytes • verified save, stale/concurrent/foreign files, ENOSPC, interruptions, absent and repeated restore, exact delete, directory snapshot");
        }finally{
            Shizuku.fail="";Shizuku.beforeRename=null;
            try(java.util.stream.Stream<Path> paths=Files.walk(root)){
                for(Path p:paths.sorted(Comparator.reverseOrder()).toArray(Path[]::new))Files.deleteIfExists(p);
            }
        }
    }
    public static void main(String[] args)throws Exception{
        if(args.length==0)throw new IllegalArgumentException("Expected a mobile ZIP");
        for(String path:args)test(Files.readAllBytes(Paths.get(path)));
    }
}
