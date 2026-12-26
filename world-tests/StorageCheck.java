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
            reject(()->saveEdited(path,original,foreign,context));
            reject(()->saveEdited(path,edited,original,context));
            reject(()->saveEdited(SAVE_DIR+"/profile",original,edited,context));
            reject(()->saveEdited(SAVE_DIR+"/../outside",original,edited,context));
            check(listBackups().isEmpty());
            reject(()->checkpoint(path,foreign,context));
            reject(()->checkpoint(path,edited,context));
            String snapshot=checkpoint(path,original,context);
            expect(snapshot,original);expect(path,original);
            check(listBackups().size()==1);
            for(String fail:new String[]{"backup","permission","disk","truncated","rename"}){
                Shizuku.fail=fail;
                reject(()->saveEdited(path,original,edited,context));
                Shizuku.fail="";
                expect(path,original);
                check(Files.list(file(SAVE_DIR)).noneMatch(p->p.toString().endsWith(".srml_editor_tmp")));
            }
            Shizuku.beforeRename=()->put(path,foreign);
            reject(()->saveEdited(path,original,edited,context));
            expect(path,foreign);
            put(path,original);
            String backup=saveEdited(path,original,edited,context);
            expect(path,edited);expect(backup,original);
            Recovery stale=previewRestore(backup,context);
            put(path,original);
            reject(()->restoreBackup(stale));
            expect(path,original);
            put(path,edited);
            Recovery plan=previewRestore(backup,context);
            put(backup,foreign);
            reject(()->restoreBackup(plan));
            put(backup,original);
            RestoreResult restored=restoreBackup(previewRestore(backup,context));
            expect(path,original);expect(backup,original);
            expect(restored.conflictBackupPath,edited);
            put(path,foreign);
            reject(()->previewRestore(backup,context));
            expect(path,foreign);
            Files.delete(file(path));
            Recovery absent=previewRestore(backup,context);
            check(absent.previous==null);
            Shizuku.beforeRename=()->put(path,foreign);
            reject(()->restoreBackup(absent));
            expect(path,foreign);
            Files.delete(file(path));
            check(!restoreBackup(previewRestore(backup,context)).hadConflict());
            expect(backup,original);expect(path,original);
            Files.delete(file(path));
            restoreBackup(previewRestore(backup,context));expect(backup,original);expect(path,original);
            Stage stage=stageForEditing(context,path,false);
            check(Arrays.equals(original,Files.readAllBytes(stage.file.toPath())));
            put(path,edited);
            reject(()->saveEdited(path,Files.readAllBytes(stage.file.toPath()),edited,context));
            put(path,original);
            Shizuku.fail="post";
            reject(()->saveEdited(path,original,edited,context));
            Shizuku.fail="";
            expect(path,edited);
            check(listBackups().size()>=4);
            backupPtSaves();backupPtSaves();
            expect(PT_SAVES_BACKUP_DIR+"/"+name,edited);
            expect(PT_SAVES_BACKUP_DIR+"/profile",new byte[]{4,1});
            expect(PT_SAVES_BACKUP_DIR+"/settings",new byte[]{6,7});
            String broken=BACKUP_DIR+"/bad (01.01.2026 10-10)";
            put(broken,Arrays.copyOf(original,original.length-12));
            reject(()->previewRestore(broken,context));
            reject(()->deleteBackup(backup,edited));
            reject(()->deleteBackup(path,edited));
            deleteBackup(backup,original);
            check(!Files.exists(file(backup)));
            expect(path,edited);expect(restored.conflictBackupPath,edited);
            BackupVault vault=new BackupVault(context);
            check(vault.list().items.size()==2);
            BackupVault.Entry keep=vault.put(name,original,cache);
            BackupVault.Entry newer=vault.put(name,edited,cache);
            check(vault.list().items.size()==2&&vault.list().bytes==original.length+edited.length);
            reject(()->vault.put("profile",original,cache));
            reject(()->vault.put("../bad",original,cache));
            reject(()->vault.put(name,new byte[100],cache));
            reject(()->vault.delete(newer,original));
            Path dir=new File(context.getNoBackupFilesDir(),"world-copies").toPath();
            Files.write(dir.resolve("stopped.part"),new byte[16]);
            check(vault.list().items.size()==2&&vault.list().damaged==0);
            Files.move(file(BACKUP_DIR),root.resolve("unavailable-backups"));
            Files.move(file(SAVE_DIR),root.resolve("unavailable-worlds"));
            Shizuku.fail="permission";
            check(Arrays.equals(vault.read(keep),original));
            reject(()->previewPrivate(keep,context));
            Shizuku.fail="";
            Recovery recoverLocal=previewPrivate(keep,context);
            check(recoverLocal.previous==null);
            Path privateCopy=dir.resolve(keep.key+BackupVault.EXT);
            byte[] pristine=Files.readAllBytes(privateCopy);
            byte[] damaged=pristine.clone();damaged[damaged.length-5]^=1;
            Files.write(privateCopy,damaged);
            reject(()->restoreBackup(recoverLocal));
            reject(()->vault.put(name,original,cache));
            check(!Files.exists(file(path)));
            Files.write(privateCopy,Arrays.copyOf(damaged,19));
            check(vault.list().damaged==1);
            reject(()->previewPrivate(keep,context));
            Files.write(privateCopy,pristine);
            check(!restoreBackup(previewPrivate(keep,context)).hadConflict());expect(path,original);
            check(restoreBackup(previewPrivate(newer,context)).hadConflict());expect(path,edited);
            check(vault.list().items.size()==2);
            put(path,foreign);reject(()->previewPrivate(keep,context));expect(path,foreign);
            vault.delete(newer,edited);check(vault.list().items.size()==1);
            check(Arrays.equals(vault.read(keep),original));
            put(path,edited);
            String managed=checkpoint(path,edited,context);
            BackupCatalog history=new BackupCatalog(context);
            List<BackupCatalog.Item> offline=history.refresh(false);
            check(offline.size()==2&&history.damaged==0);
            BackupCatalog.Item first=offline.get(0);
            reject(()->history.read(first));
            byte[] baseline=history.inspect(first).bytes();
            check(Arrays.equals(baseline,history.read(first)));
            check(first.checksum().length()==64);
            List<BackupCatalog.Item> online=history.refresh(true);
            reject(()->history.read(first));
            reject(()->history.resolve("../other",true));
            BackupCatalog.Item item=online.stream().filter(i->!i.internal()&&i.game.path.equals(managed)).findFirst().get();
            reject(()->history.resolve(item.id,false));
            reject(()->history.delete(item));
            check(history.inspect(item).sameWorld(world));
            put(managed,original);
            reject(()->history.delete(item));reject(()->history.preview(item));reject(()->history.protect(item));
            expect(managed,original);
            put(managed,edited);
            vault.delete(newer,edited);check(vault.list().items.size()==1);
            history.protect(item);check(vault.list().items.size()==2);
            history.delete(item);check(!Files.exists(file(managed)));expect(path,edited);
            reject(()->history.read(item));
            check(Arrays.equals(vault.read(newer),edited));
            System.out.println("PASS catalog, offline listing, selected revision hash, stale actions and independent deletion");
            System.out.println("PASS independent vault, deduplication, interrupted/corrupt copies and loss of both game directories");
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
