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
        web.addJavascriptInterface(new Object(){@JavascriptInterface public void closeStudio(){runOnUiThread(()->{leaving=true;finish();});}},"DrawingAndroid");
        web.loadUrl("https://"+HOST+"/index.html?mode="+(dark?"dark":"light")+"&font="+font);
    }
    private boolean allowed(Uri u){return "https".equals(u.getScheme())&&HOST.equals(u.getHost())&&(u.getPort()==-1||u.getPort()==443);}
    private WebResourceResponse error(int code,String reason){return new WebResourceResponse("text/plain","UTF-8",code,reason,Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));}
    private WebResourceResponse local(Uri u){
        if("blob".equals(u.getScheme())||"data".equals(u.getScheme()))return null;
        if(!allowed(u))return error(403,"Forbidden");
        String p=u.getPath();if(p==null||p.contains("..")||p.contains("\\"))return error(403,"Forbidden");
        if(p.equals("/"))p="/index.html";
        String n=p.substring(1),l=n.toLowerCase(Locale.ROOT);
        String mime=l.endsWith(".html")?"text/html":l.endsWith(".css")?"text/css":l.endsWith(".js")||l.endsWith(".mjs")?"application/javascript":l.endsWith(".json")?"application/json":l.endsWith(".svg")?"image/svg+xml":l.endsWith(".png")?"image/png":l.endsWith(".ttf")?"font/ttf":l.endsWith(".txt")?"text/plain":"application/octet-stream";
        try{return new WebResourceResponse(mime,mime.startsWith("text/")||mime.contains("javascript")||mime.contains("json")?"UTF-8":null,getAssets().open(n.startsWith("fonts/")?n:"drawing-studio/"+n));}
        catch(Exception e){return error(404,"Not Found");}
    }
    @Override protected void onActivityResult(int r,int result,Intent data){super.onActivityResult(r,result,data);if(r==4701&&picker!=null){ValueCallback<Uri[]> cb=picker;picker=null;cb.onReceiveValue(result==RESULT_OK&&data!=null&&data.getData()!=null?new Uri[]{data.getData()}:null);}}
    @Override public void onBackPressed(){if(web==null||leaving){finish();return;}web.evaluateJavascript("window.CreativeDrawingHost ? (window.CreativeDrawingHost.back(),true) : false",v->{if("false".equals(v)||v==null)finish();});}
    @Override protected void onPause(){if(web!=null)web.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();}
    @Override protected void onDestroy(){if(picker!=null){picker.onReceiveValue(null);picker=null;}if(web!=null){root.removeView(web);web.removeJavascriptInterface("DrawingAndroid");web.destroy();web=null;}super.onDestroy();}
}
