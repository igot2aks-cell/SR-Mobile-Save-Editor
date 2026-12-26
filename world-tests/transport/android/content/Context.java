package android.content;
import java.io.File;
/** JVM test stand-in. Never packaged into the Android app. */
public class Context {
    private final File cache;
    public Context(File cache){this.cache=cache;}
    public File getCacheDir(){return cache;}
    public File getNoBackupFilesDir(){return new File(cache,"private");}
}
