package com.srmlmobile.saveeditor;
import java.nio.file.*;
import java.util.Arrays;

/** Input and output are the original mobile ZIP and in-memory JS edits. */
public class EditCheck {
    public static void main(String[] args)throws Exception{
        byte[] zip=Files.readAllBytes(Paths.get(args[0]));
        WorldArchive original=new WorldArchive(zip);
        original.verifyStructure();
        for(int i=1;i<args.length;i++){
            Path payload=Paths.get(args[i]);
            byte[] changes=Files.readAllBytes(payload);
            byte[] edited=original.repackVerified(changes);
            WorldArchive parsed=new WorldArchive(edited);
            original.verifyEdit(parsed);
            if(!Arrays.equals(parsed.payload(),changes)||!Arrays.equals(parsed.repackVerified(changes),edited))
                throw new AssertionError("Package changed a payload");
            Files.write(payload,parsed.payload());
        }
    }
}
