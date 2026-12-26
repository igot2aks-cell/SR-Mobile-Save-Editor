package rikka.shizuku;
import java.io.*;
import java.nio.file.*;

/** Isolate every shell path in a fresh test directory, with deterministic faults. */
public final class Shizuku {
    public static final String DEVICE="/storage/emulated/0/";
    public static Path root;
    public static String fail="";
    public static Runnable beforeRename;
    public static Path file(String name){
        if(!name.startsWith(DEVICE))throw new AssertionError("Not a device path");
        Path value=root.resolve(name.substring(DEVICE.length())).normalize();
        if(!value.startsWith(root))throw new AssertionError("Path left test root");
        return value;
    }
    public static Process newProcess(String[] args,String[] env,String cwd)throws IOException{
        if(root==null||!args[0].equals("sh")||!args[1].equals("-c")||!args[2].contains(DEVICE))
            throw new AssertionError("Unexpected transport");
        String command=args[2].replace(DEVICE,root.toString()+"/");
        if(command.contains("/storage/"))throw new AssertionError("Live device path");
        if(command.startsWith("find "))command+=" | sed -z 's|^"+root+"/|"+DEVICE+"|'";
        boolean publish=command.contains("(sync ");
        if(publish&&beforeRename!=null){Runnable f=beforeRename;beforeRename=null;f.run();}
        if(fail.equals("permission"))throw new IOException("Shizuku permission lost");
        if(fail.equals("backup")&&command.startsWith("cp -p"))command="exit 1";
        if(fail.equals("rename")&&publish)command="exit 1";
        if(fail.equals("disk")&&command.startsWith("umask"))command="cat > /dev/null; exit 1";
        if(fail.equals("truncated")&&command.startsWith("umask"))command=command.replace("cat >","(head -c 100; cat >/dev/null) >");
        if(fail.equals("post")&&publish)command+=" && exit 1";
        return new ProcessBuilder("sh","-c",command).directory(root.toFile()).start();
    }
}
