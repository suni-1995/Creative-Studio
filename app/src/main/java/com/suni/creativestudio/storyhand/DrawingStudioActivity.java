package com.suni.creativestudio.storyhand;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.TextView;
import java.io.*;
import java.util.Locale;
import java.util.Collections;

/** Independent offline drawing origin; no access to the main app bridge. */
public class DrawingStudioActivity extends Activity {
    private static final String HOST="drawing.creative.local";
    private WebView web;
    private FrameLayout root;
    private boolean dark,leaving;
    private ValueCallback<Uri[]> picker;
    private DrawingStore store;
    private String ioKind,ioId,ioFormat;
    private final java.util.concurrent.ExecutorService io=java.util.concurrent.Executors.newSingleThreadExecutor();
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        dark=getIntent().getBooleanExtra("dark_mode",true);
        String font=getIntent().getStringExtra("font");
        if(font==null||!font.matches("system|serif|mono|light|condensed"))font="system";
        int bg=Color.parseColor(dark?"#17171B":"#F5F4F2");
        getWindow().setStatusBarColor(bg);getWindow().setNavigationBarColor(bg);
        getWindow().getDecorView().setSystemUiVisibility(dark?0:View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|(android.os.Build.VERSION.SDK_INT>=26?View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR:0));
        root=new FrameLayout(this);root.setBackgroundColor(bg);
        root.setOnApplyWindowInsetsListener((v,insets)->{
            if(android.os.Build.VERSION.SDK_INT>=30){
                android.graphics.Insets b=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
                v.setPadding(b.left,b.top,b.right,b.bottom);
            }else v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
            return insets;
        });
        setContentView(root);root.requestApplyInsets();
        try{store=new DrawingStore(this);}catch(Exception e){TextView msg=new TextView(this);msg.setText("그림 저장소를 열지 못했습니다: "+e.getMessage());msg.setTextColor(dark?Color.WHITE:Color.BLACK);root.addView(msg);return;}
        web=new WebView(this);web.setBackgroundColor(bg);root.addView(web,new FrameLayout.LayoutParams(-1,-1));
        WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);s.setAllowContentAccess(true);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportZoom(false);s.setBuiltInZoomControls(false);s.setDisplayZoomControls(false);
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){return local(r.getUrl());}
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,String u){return local(Uri.parse(u));}
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return !allowed(r.getUrl())||!"/index.html".equals(r.getUrl().getPath());}
            @Override public boolean shouldOverrideUrlLoading(WebView v,String u){Uri r=Uri.parse(u);return !allowed(r)||!"/index.html".equals(r.getPath());}
            @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail detail){
                if(web==v){root.removeView(v);web=null;v.destroy();TextView msg=new TextView(DrawingStudioActivity.this);msg.setText("그림 화면이 종료되었습니다. 다시 열어 주세요. 마지막 저장본은 유지됩니다.");msg.setTextColor(dark?Color.WHITE:Color.BLACK);msg.setPadding(24,24,24,24);root.addView(msg);}return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(picker!=null)picker.onReceiveValue(null);picker=cb;
                try{Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("image/*");startActivityForResult(i,4701);}
                catch(Exception e){picker.onReceiveValue(null);picker=null;}return true;
            }
        });
        DrawingPenInput penInput=new DrawingPenInput();
        web.setOnTouchListener(penInput);
        web.addJavascriptInterface(penInput,"DrawingPen");
        web.addJavascriptInterface(store,"DrawingStorage");
        web.addJavascriptInterface(new Object(){
            @JavascriptInterface public void closeStudio(){runOnUiThread(()->{leaving=true;finish();});}
            @JavascriptInterface public void transfer(String kind,String key,String format,String name){runOnUiThread(()->startTransfer(kind,key,format,name));}
        },"DrawingAndroid");
        web.loadUrl("https://"+HOST+"/index.html?mode="+(dark?"dark":"light")+"&font="+font);
    }
    private boolean allowed(Uri u){return "https".equals(u.getScheme())&&HOST.equals(u.getHost())&&(u.getPort()==-1||u.getPort()==443);}
    private WebResourceResponse error(int code,String reason){return new WebResourceResponse("text/plain","UTF-8",code,reason,Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));}
    private WebResourceResponse local(Uri u){
        if("blob".equals(u.getScheme())||"data".equals(u.getScheme()))return null;
        if(!allowed(u))return error(403,"Forbidden");
        String p=u.getPath();if(p==null||p.contains("..")||p.contains("\\"))return error(403,"Forbidden");
        if(p.startsWith("/studio-data/")){
            String[] parts=p.split("/");
            if(parts.length!=4||!parts[2].matches("[0-9a-fA-F-]{36}")||!("ora".equals(parts[3])||"thumb".equals(parts[3])))return error(404,"Not Found");
            try{return new WebResourceResponse("thumb".equals(parts[3])?"image/png":"application/octet-stream",null,200,"OK",Collections.singletonMap("Cache-Control","no-store"),store.open(parts[2],"thumb".equals(parts[3])));}
            catch(Exception e){return error(404,"Not Found");}
        }
        if(p.equals("/"))p="/index.html";
        String n=p.substring(1),l=n.toLowerCase(Locale.ROOT);
        String mime=l.endsWith(".html")?"text/html":l.endsWith(".css")?"text/css":l.endsWith(".js")||l.endsWith(".mjs")?"application/javascript":l.endsWith(".json")?"application/json":l.endsWith(".svg")?"image/svg+xml":l.endsWith(".png")?"image/png":l.endsWith(".ttf")?"font/ttf":l.endsWith(".txt")?"text/plain":"application/octet-stream";
        try{return new WebResourceResponse(mime,mime.startsWith("text/")||mime.contains("javascript")||mime.contains("json")?"UTF-8":null,getAssets().open(n.startsWith("fonts/")?n:"drawing-studio/"+n));}
        catch(Exception e){return error(404,"Not Found");}
    }
    private void transferResult(boolean success,String message){
        runOnUiThread(()->{ioKind=null;ioId=null;ioFormat=null;if(web!=null)web.evaluateJavascript("window.CreativeDrawingHost?.transferDone("+success+","+org.json.JSONObject.quote(message)+")",null);});
    }
    private void startTransfer(String kind,String key,String format,String name){
        if(ioKind!=null){transferResult(false,"다른 파일 작업 중입니다.");return;}
        if(!"backup".equals(kind)&&!"restore".equals(kind)&&!"export".equals(kind)){transferResult(false,"지원하지 않는 작업입니다.");return;}
        if("export".equals(kind)&&(!("png".equals(format)||"jpg".equals(format))||key==null||!key.matches("[0-9a-fA-F-]{36}"))){transferResult(false,"잘못된 그림 정보입니다.");return;}
        ioKind=kind;ioId=key;ioFormat=format;
        try{boolean read="restore".equals(kind);Intent i=new Intent(read?Intent.ACTION_OPEN_DOCUMENT:Intent.ACTION_CREATE_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType(read?"*/*":"backup".equals(kind)?"application/zip":"png".equals(format)?"image/png":"image/jpeg");
            if(!read)i.putExtra(Intent.EXTRA_TITLE,"backup".equals(kind)?"Drawing_Backup.zip":name.replaceAll("[\\\\/:*?\"<>|]","_")+"."+format);
            startActivityForResult(i,4702);
        }catch(Exception e){transferResult(false,String.valueOf(e.getMessage()));}
    }
    @Override protected void onActivityResult(int r,int result,Intent data){
        super.onActivityResult(r,result,data);
        if(r==4701&&picker!=null){ValueCallback<Uri[]> cb=picker;picker=null;cb.onReceiveValue(result==RESULT_OK&&data!=null&&data.getData()!=null?new Uri[]{data.getData()}:null);return;}
        if(r!=4702||ioKind==null)return;
        if(result!=RESULT_OK||data==null||data.getData()==null){transferResult(false,"취소했습니다.");return;}
        final Uri uri=data.getData();final String kind=ioKind,key=ioId,format=ioFormat;
        io.execute(()->{try{
            if("restore".equals(kind)){try(InputStream in=getContentResolver().openInputStream(uri)){if(in==null)throw new IOException("파일을 열 수 없습니다.");int count=store.restore(in);transferResult(true,count+"개 작품을 복원했습니다.");}}
            else{try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){if(out==null)throw new IOException("파일을 저장할 수 없습니다.");if("backup".equals(kind))store.backup(out);else store.exportImage(key,format,out);}transferResult(true,"저장했습니다.");}
        }catch(Exception e){transferResult(false,"파일 작업 실패: "+e.getMessage());}});
    }
    @Override public void onBackPressed(){if(web==null||leaving){finish();return;}web.evaluateJavascript("window.CreativeDrawingHost ? (window.CreativeDrawingHost.back(),true) : false",v->{if("false".equals(v)||v==null)finish();});}
    @Override protected void onPause(){if(web!=null){web.evaluateJavascript("window.CreativeDrawingHost?.pauseSave()",null);web.onPause();}super.onPause();}
    @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();}
    @Override protected void onDestroy(){if(picker!=null){picker.onReceiveValue(null);picker=null;}if(web!=null){root.removeView(web);web.removeJavascriptInterface("DrawingAndroid");web.removeJavascriptInterface("DrawingStorage");web.removeJavascriptInterface("DrawingPen");web.setOnTouchListener(null);web.destroy();web=null;}io.shutdown();super.onDestroy();}
}
