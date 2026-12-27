package com.srmlmobile.saveeditor;

import android.app.Activity;
import android.content.*;
import android.content.res.Configuration;
import android.os.Bundle;
import android.graphics.*;
import android.net.Uri;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import android.util.Base64;
import android.util.AtomicFile;
import org.json.*;
import java.util.*;
import java.util.concurrent.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import rikka.shizuku.Shizuku;

/** Private, offline WebView. The page never receives file-system paths or shell access. */
public final class WorldActivity extends Activity {
    private static final int PICK=904, EXPORT=905, IMAGE=906, PERMISSION=907;
    private static final int SETTINGS=908, PRESETS=909, COMPARE=910;
    private static final int JSON_LIMIT=12*1024*1024;
    private static final String DIR=ShizukuFileAccess.SAVE_DIR+"/";
    private WebView web;
    private FrameLayout root;
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private volatile boolean closed=false;
    private final Gateway bridge=new Gateway();
    private volatile byte[] exportBytes;
    private volatile String exportId;
    private final Shizuku.OnRequestPermissionResultListener perm=new Shizuku.OnRequestPermissionResultListener(){
        public void onRequestPermissionResult(int requestCode,int result) {
            if(requestCode==PERMISSION) event("permission",result==0?"ok":"denied");
        }
    };
    public void onCreate(Bundle saved) {
        super.onCreate(saved);
        root=new FrameLayout(this){
            @Override public WindowInsets onApplyWindowInsets(WindowInsets insets) {
                setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),
                        insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
                return insets;
            }
        };
        root.setBackgroundColor(Color.BLACK);
        web=new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        WebSettings settings=web.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setJavaScriptEnabled(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setDomStorageEnabled(true);
        settings.setTextZoom(100);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView w,String url){return true;}
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest request){return true;}
        });
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(bridge,"NativeWorld");
        root.addView(web,new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        try {
            String html=assetText("index.html")
                .replace("/*WORLD_CSS*/",fontCss()+assetText("style.css"))
                .replace("/*WORLD_ENGINE*/",assetText("engine.js"))
                .replace("/*WORLD_CATALOG*/",assetText("catalog.js"))
                .replace("/*WORLD_ATLAS*/",assetText("atlas.js"))
                .replace("/*WORLD_PORTABLE*/",assetText("portable.js"))
                .replace("/*WORLD_FARM*/",assetText("farm.js"))
                .replace("/*WORLD_FARM_UI*/",assetText("farm-ui.js"))
                .replace("/*WORLD_RECIPES*/",assetText("recipes.js"))
                .replace("/*WORLD_RECIPE_UI*/",assetText("recipe-ui.js"))
                .replace("/*WORLD_EXCHANGE*/",assetText("exchange.js"))
                .replace("/*WORLD_EXCHANGE_UI*/",assetText("exchange-ui.js"))
                .replace("/*WORLD_BACKUPS*/",assetText("backups.js"))
                .replace("/*WORLD_WORLD_INDEX*/",assetText("world-index.js"))
                .replace("/*WORLD_LENS*/",assetText("lens.js"))
                .replace("/*WORLD_MANAGEMENT*/",assetText("management.js"))
                .replace("/*WORLD_MANAGE_UI*/",assetText("manage-ui.js"))
                .replace("/*WORLD_MAP*/",assetText("map.js"))
                .replace("/*WORLD_APP*/",assetText("app.js"));
            web.loadDataWithBaseURL("https://world.srml.invalid/",html,"text/html","UTF-8",null);
        } catch(Exception e){toast("Не удалось открыть интерфейс. "+e.getMessage());classic();}
        try {Shizuku.addRequestPermissionResultListener(perm);}catch(Throwable ignored){}
    }
    private void classic(){
        startActivity(new Intent(WorldActivity.this,MainActivity.class));
    }
    private String fontCss(){
        String path="fonts/Nunito-Full-Version/Desktop Fonts/Nunito Sans/NunitoSans-VariableFont_YTLC,opsz,wdth,wght.ttf";
        try(InputStream in=getAssets().open(path)){
            return "@font-face{font-family:SRNunito;src:url(data:font/ttf;base64,"+b64(WorldArchive.readLimit(in,1024*1024))+") format('truetype');font-weight:200 900;font-display:swap;}\n";
        }catch(Exception e){return "";}
    }
    private String assetText(String file)throws IOException{
        try(InputStream in=getAssets().open("world/"+file)){
            return new String(WorldArchive.readLimit(in,3*1024*1024),StandardCharsets.UTF_8);
        }
    }
    private void toast(String msg){Toast.makeText(this,msg,Toast.LENGTH_LONG).show();}
    private void event(final String name,final String value){
        runOnUiThread(new Runnable(){public void run(){
            if(!closed && web!=null)web.evaluateJavascript("window.receiveWorld&&window.receiveWorld("+JSONObject.quote(name)+","+JSONObject.quote(value)+")",null);
        }});
    }
    @Override public void onBackPressed(){
        if(web!=null)web.evaluateJavascript("if(window.worldBack)window.worldBack();else NativeWorld.ui('exit')",null);
        else finish();
    }
    @Override protected void onResume(){super.onResume();if(web!=null)event("resume","");}
    @Override protected void onDestroy(){
        closed=true;
        try{Shizuku.removeRequestPermissionResultListener(perm);}catch(Throwable ignored){}
        worker.shutdown();
        if(web!=null){web.removeJavascriptInterface("NativeWorld");root.removeView(web);web.destroy();web=null;}
        super.onDestroy();
    }
    private static String error(Throwable t){
        String m=t.getMessage();return m==null?t.getClass().getSimpleName():m;
    }
    private static int permission(){
        try{return !Shizuku.pingBinder()?0:(Shizuku.checkSelfPermission()==0?2:1);}
        catch(Throwable ignored){return 0;}
    }
    private static String b64(byte[] b){return Base64.encodeToString(b,Base64.NO_WRAP);}
    private static JSONObject ok()throws JSONException{return new JSONObject().put("ok",true);}
    private static String filename(String path)throws IOException{
        if(!path.startsWith(DIR))throw new IOException("Файл находится вне папки сохранений");
        return WorldArchive.safeFilename(path.substring(DIR.length()));
    }
    @Override protected void onActivityResult(final int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code!=PICK && code!=IMAGE && code!=EXPORT && code!=SETTINGS && code!=PRESETS && code!=COMPARE)return;
        if(result!=RESULT_OK || data==null || data.getData()==null){exportBytes=null;event("cancel","");return;}
        final Uri target=data.getData();
        worker.execute(new Runnable(){public void run(){
            try {
                if(!"content".equals(target.getScheme()))throw new IOException("Выбери документ в системном проводнике");
                if(code==EXPORT){
                    byte[] copy=exportBytes;
                    if(copy==null)throw new IOException("Повтори экспорт");
                    try(OutputStream stream=getContentResolver().openOutputStream(target,"wt")){
                        if(stream==null)throw new IOException("Нет доступа к файлу");
                        stream.write(copy);
                    }
                    try(InputStream verify=getContentResolver().openInputStream(target)){
                        if(verify==null || !Arrays.equals(copy,WorldArchive.readLimit(verify,copy.length)))
                            throw new IOException("Не удалось подтвердить содержимое экспортированной копии");
                    }
                    String completed=exportId;
                    exportBytes=null;
                    event("exported",completed);
                } else {
                    try(InputStream input=getContentResolver().openInputStream(target)){
                        if(input==null)throw new IOException("Файл недоступен");
                        if(code==SETTINGS || code==PRESETS){
                            String text=new String(WorldArchive.readLimit(input,JSON_LIMIT),StandardCharsets.UTF_8);
                            event(code==SETTINGS?"settings":"presets",text);
                        } else if(code==PICK || code==COMPARE) {
                            WorldArchive pending=new WorldArchive(WorldArchive.readLimit(input,WorldArchive.LIMIT),getCacheDir());
                            if(code==COMPARE)event("compare",b64(pending.payload()));
                            else event("opened",bridge.offer(pending,null,"Файл").toString());
                        }else{
                            byte[] data=WorldArchive.readLimit(input,24*1024*1024);
                            BitmapFactory.Options o=new BitmapFactory.Options();o.inJustDecodeBounds=true;
                            BitmapFactory.decodeByteArray(data,0,data.length,o);
                            if(o.outWidth<=0||o.outHeight<=0)throw new IOException("Нужно изображение PNG, JPEG или WebP");
                            o.inJustDecodeBounds=false;o.inSampleSize=1;
                            while(Math.max(o.outWidth,o.outHeight)/o.inSampleSize>3200)o.inSampleSize*=2;
                            Bitmap image=BitmapFactory.decodeByteArray(data,0,data.length,o);
                            if(image==null)throw new IOException("Не удалось прочитать карту");
                            ByteArrayOutputStream out=new ByteArrayOutputStream();
                            image.compress(Bitmap.CompressFormat.JPEG,90,out);image.recycle();
                            bridge.photo=b64(out.toByteArray());event("image","");
                        }
                    }
                }
            }catch(Throwable e){if(code==EXPORT)exportBytes=null;event("error",error(e));}
        }});
    }

    public final class Gateway {
        private WorldArchive current,pending;
        private ShizukuFileAccess.Recovery recovery;
        private String recoveryToken;
        private String path,token,pendingPath,pendingToken;
        private volatile String photo;
        private final ArrayList<String> paths=new ArrayList<>();
        private final BackupCatalog backups=new BackupCatalog(WorldActivity.this);
        private final HashMap<String,String> iconCache=new HashMap<>();
        @JavascriptInterface public String version(){return BuildConfig.VERSION_NAME;}
        @JavascriptInterface public String icon(String file){
            try{
                if(file==null||!file.startsWith("game-icons/")||file.contains("..")||file.length()>210||
                        !(file.endsWith(".webp")||file.endsWith(".png")))return "";
                if(iconCache.containsKey(file))return iconCache.get(file);
                try(InputStream in=getAssets().open(file)){
                    Bitmap pic=BitmapFactory.decodeStream(in);
                    if(pic==null)return "";
                    float scale=104f/Math.max(pic.getWidth(),pic.getHeight());
                    Bitmap mini=Bitmap.createScaledBitmap(pic,Math.max(1,Math.round(pic.getWidth()*scale)),Math.max(1,Math.round(pic.getHeight()*scale)),true);
                    ByteArrayOutputStream buf=new ByteArrayOutputStream();
                    mini.compress(Bitmap.CompressFormat.PNG,100,buf);
                    if(mini!=pic)mini.recycle();pic.recycle();
                    String s="data:image/png;base64,"+b64(buf.toByteArray());
                    iconCache.put(file,s);return s;
                }
            }catch(Throwable e){return "";}
        }
        // Fixed offline asset. Untrusted paths are never accepted from the page.
        @JavascriptInterface public String atlas(){
            try(InputStream in=getAssets().open("world/range.webp")){
                return b64(WorldArchive.readLimit(in,2*1024*1024));
            }catch(IOException e){return "";}
        }
        @JavascriptInterface public String photo(){String s=photo;photo=null;return s==null?"":s;}
        @JavascriptInterface public int state(){return permission();}
        @JavascriptInterface public void ui(final String op){
            runOnUiThread(new Runnable(){public void run(){
                if(closed)return;
                try{
                    if("exit".equals(op))finish();
                    else if("classic".equals(op)){
                        getSharedPreferences("srml_settings",MODE_PRIVATE).edit().putBoolean("russian",true).apply();
                        classic();
                    } else if("permission".equals(op)){
                        int s=permission();
                        if(s==1)Shizuku.requestPermission(PERMISSION);
                        else event("permission",s==2?"ok":"offline");
                    } else if("file".equals(op)||"image".equals(op)||"settings".equals(op)||"presets".equals(op)||"compare".equals(op)){
                        boolean image="image".equals(op);
                        Intent i=new Intent("android.intent.action.OPEN_DOCUMENT");
                        i.addCategory(Intent.CATEGORY_OPENABLE);
                        i.setType(image?"image/*":"*/*");
                        startActivityForResult(i,image?IMAGE:"settings".equals(op)?SETTINGS:
                                "presets".equals(op)?PRESETS:"compare".equals(op)?COMPARE:PICK);
                    } else if(op!=null && op.matches("theme#[0-9a-fA-F]{6}")){
                        int c=Color.parseColor(op.substring(5));root.setBackgroundColor(c);web.setBackgroundColor(c);
                        getWindow().setStatusBarColor(c);getWindow().setNavigationBarColor(c);
                        getWindow().getDecorView().setSystemUiVisibility(Color.green(c)>150?0x2010:0);
                    }
                }catch(Throwable e){event("error",error(e));}
            }});
        }
        synchronized JSONObject offer(WorldArchive archive,String target,String source)throws JSONException{
            pending=archive;pendingPath=target;pendingToken=UUID.randomUUID().toString();
            return ok().put("token",pendingToken).put("source",source).put("remote",target!=null).put("payload",b64(archive.payload()));
        }
        private String exportDocument(byte[] data,String id,String name,String mime)throws Exception{
            if(exportBytes!=null)throw new IOException("Уже идёт экспорт");
            exportId=id;
            exportBytes=data;
            runOnUiThread(()->{
                try{
                    Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType(mime);i.putExtra(Intent.EXTRA_TITLE,name);
                    startActivityForResult(i,EXPORT);
                }catch(Throwable e){exportBytes=null;event("error",error(e));}
            });
            return ok().toString();
        }
        private String settings(String op,String arg)throws Exception{
            SharedPreferences prefs=getSharedPreferences("srml_settings",MODE_PRIVATE);
            AtomicFile snapshot=new AtomicFile(new File(getFilesDir(),"before-import.json"));
            if("preferences".equals(op)){
                JSONObject values=new JSONObject();
                for(String key:new String[]{"russian","dark_theme"})
                    if(prefs.contains(key))values.put(key,prefs.getBoolean(key,false));
                return ok().put("classic",values).put("undo",snapshot.getBaseFile().exists()).toString();
            }
            if("setPreferences".equals(op)){
                JSONObject values=new JSONObject(arg);
                SharedPreferences.Editor change=prefs.edit();
                for(String key:new String[]{"russian","dark_theme"}){
                    if(values.has(key))change.putBoolean(key,values.getBoolean(key));
                    else change.remove(key);
                }
                if(!change.commit())throw new IOException("Не удалось обновить настройки");
                return ok().toString();
            }
            if("readRollback".equals(op)){
                try(InputStream in=snapshot.openRead()){
                    return ok().put("text",new String(WorldArchive.readLimit(in,JSON_LIMIT),StandardCharsets.UTF_8)).toString();
                }
            }
            byte[] data=arg.getBytes(StandardCharsets.UTF_8);
            if(data.length>JSON_LIMIT)throw new IOException("Превышен размер файла настроек");
            if("saveRollback".equals(op)){
                FileOutputStream out=snapshot.startWrite();
                try{out.write(data);snapshot.finishWrite(out);}
                catch(IOException e){snapshot.failWrite(out);throw e;}
                try(InputStream in=snapshot.openRead()){
                    if(!Arrays.equals(data,WorldArchive.readLimit(in,JSON_LIMIT)))throw new IOException("Ошибка контрольного чтения настроек");
                }
                return ok().toString();
            }
            boolean presets="exportPresets".equals(op);
            return exportDocument(data,presets?"presets":"settings",presets?"SRML-Presets.json":"SRML-Settings.json","application/json");
        }
        @JavascriptInterface public synchronized String call(String op,String arg){
            try{
                if(closed)throw new IOException("Закрой и заново открой приложение");
                if(Arrays.asList("preferences","setPreferences","saveRollback","readRollback","exportSettings","exportPresets").contains(op))
                    return settings(op,arg);
                if("refresh".equals(op)){
                    if(path==null||!arg.equals(token)||exportBytes!=null)throw new IOException("Открой мир заново");
                    String name=filename(path);
                    return offer(new WorldArchive(ShizukuFileAccess.read(path),getCacheDir()),path,name).toString();
                }
                if("accept".equals(op)){
                    if(pending==null||!arg.equals(pendingToken))throw new IOException("Мир изменился");
                    current=pending;token=pendingToken;path=pendingPath;pending=null;pendingToken=null;return ok().toString();
                }
                if("drop".equals(op)){current=null;pending=null;path=null;token=null;pendingToken=null;return ok().toString();}
                if("save".equals(op)||"export".equals(op)){
                    if(current==null || exportBytes!=null)throw new IOException("Мир недоступен или идёт экспорт");
                    int split=arg.indexOf(':');
                    if(split<1 || !arg.substring(0,split).equals(token))throw new IOException("Сеанс устарел");
                    byte[] edited=current.repackVerified(Base64.decode(arg.substring(split+1),Base64.NO_WRAP));
                    if("export".equals(op)){
                        return exportDocument(edited,token,path==null?"SRML_world.sav":filename(path),"application/octet-stream");
                    }
                    if(path==null||permission()!=2)throw new IOException("Для этого мира доступен только экспорт");
                    filename(path);
                    WorldArchive checked=new WorldArchive(edited,getCacheDir());
                    String backup=ShizukuFileAccess.saveEdited(path,current.bytes(),edited,WorldActivity.this);
                    current=checked;
                    return ok().put("backup",new File(backup).getName()).toString();
                }
                if("copies".equals(op)){
                    recovery=null;recoveryToken=null;
                    JSONArray list=new JSONArray();
                    boolean online=permission()==2;
                    for(BackupCatalog.Item item:backups.refresh(online)){
                        list.put(new JSONObject().put("id",item.id).put("name",item.name).put("local",item.internal())
                            .put("stamp",item.stamp).put("time",item.time));
                    }
                    return ok().put("rows",list).put("online",online).put("bytes",backups.privateBytes)
                        .put("damaged",backups.damaged).put("gameError",backups.gameError).put("privateError",backups.privateError).toString();
                }
                if(Arrays.asList("copyInfo","copy","copyExport","copyDelete","copyProtect").contains(op)){
                    BackupCatalog.Item item=backups.resolve(arg,permission()==2);
                    if("copyInfo".equals(op)){
                        WorldArchive checked=backups.inspect(item);
                        return ok().put("size",checked.bytes().length).put("sha256",item.checksum())
                            .put("payload",b64(checked.payload())).toString();
                    }
                    if("copyDelete".equals(op)){
                        backups.delete(item);recovery=null;recoveryToken=null;return ok().toString();
                    }
                    if("copyProtect".equals(op)){backups.protect(item);return ok().toString();}
                    byte[] data=backups.read(item);
                    if("copyExport".equals(op))return exportDocument(data,"backup",item.name,"application/octet-stream");
                    return offer(new WorldArchive(data,getCacheDir()),null,item.name).toString();
                }
                if(permission()!=2)throw new IOException("Подключи Shizuku");
                if("folderBackup".equals(op)){
                    ShizukuFileAccess.backupPtSaves();return ok().toString();
                }
                if("checkpoint".equals(op)){
                    if(current==null||path==null||!arg.equals(token)||exportBytes!=null)
                        throw new IOException("Открой актуальную версию мира");
                    String backup=ShizukuFileAccess.checkpoint(path,current.bytes(),WorldActivity.this);
                    return ok().put("backup",new File(backup).getName()).toString();
                }
                if("scan".equals(op)){
                    paths.clear();JSONArray rows=new JSONArray();int skipped=0;
                    for(String file:ShizukuFileAccess.listSaves()){
                        JSONObject row=new JSONObject().put("source",new File(file).getName()).put("id",paths.size());
                        paths.add(file);
                        try{
                            String name=filename(file);WorldArchive archive=new WorldArchive(ShizukuFileAccess.read(file),getCacheDir());
                            row.put("label",archive.label()).put("ready",true);
                        }catch(Exception e){skipped++;row.put("ready",false).put("reason",error(e));}
                        rows.put(row);
                    }
                    return ok().put("rows",rows).put("skipped",skipped).toString();
                }
                if("open".equals(op)){
                    String file=paths.get(Integer.parseInt(arg));String name=filename(file);
                    return offer(new WorldArchive(ShizukuFileAccess.read(file),getCacheDir()),file,name).toString();
                }
                if("classicOpen".equals(op)){
                    String file=paths.get(Integer.parseInt(arg));filename(file);
                    ShizukuFileAccess.Stage stage=ShizukuFileAccess.backupStage(WorldActivity.this,file);
                    runOnUiThread(new Runnable(){public void run(){
                        Intent intent=new Intent(WorldActivity.this,SaveEditorActivity.class);
                        intent.putExtra("stage_path",stage.file.getAbsolutePath());
                        intent.putExtra("target_path",stage.target);
                        intent.putExtra("backup_path",stage.backup);
                        startActivity(intent);
                    }});
                    return ok().toString();
                }
                if("restorePreview".equals(op)){
                    recovery=null;recoveryToken=null;
                    if(current!=null)throw new IOException("Закрой открытый мир перед восстановлением");
                    BackupCatalog.Item item=backups.resolve(arg,true);
                    recovery=backups.preview(item);
                    recoveryToken=UUID.randomUUID().toString();
                    return ok().put("token",recoveryToken).put("name",item.name).put("stamp",item.stamp)
                        .put("exists",recovery.previous!=null).put("payload",b64(recovery.archive.payload())).toString();
                }
                if("restore".equals(op)){
                    if(current!=null||recovery==null||!arg.equals(recoveryToken))throw new IOException("Повтори проверку копии");
                    ShizukuFileAccess.Recovery verified=recovery;
                    recovery=null;recoveryToken=null;
                    ShizukuFileAccess.RestoreResult result=ShizukuFileAccess.restoreBackup(verified);
                    return ok().put("replaced",result.hadConflict()).toString();
                }
                throw new IOException("Действие недоступно");
            }catch(Throwable e){return "{\"ok\":false,\"reason\":"+JSONObject.quote(error(e))+"}";}
        }
    }
}
