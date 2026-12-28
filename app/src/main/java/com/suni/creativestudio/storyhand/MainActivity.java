package com.suni.creativestudio.storyhand;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.NotificationManager;
import android.print.PrintManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.graphics.Bitmap;
import android.graphics.pdf.PdfRenderer;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.Manifest;
import android.content.pm.PackageManager;
import android.media.MediaPlayer;
import android.media.MediaMetadataRetriever;
import android.database.Cursor;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.os.ParcelFileDescriptor;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ImageView;
import android.widget.ProgressBar;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceResponse;
import android.widget.TextView;

import java.io.OutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import java.io.FileInputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HashSet;
import java.util.Set;
import java.util.ArrayList;
import java.util.List;
import java.util.zip.CRC32;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import java.util.zip.ZipOutputStream;
import java.util.zip.ZipInputStream;
import org.json.JSONObject;
import org.json.JSONArray;

public class MainActivity extends Activity {
    private static final int REQ_PROJECT_ALARM_NOTIFICATION = 1010;
    private String pendingAlarmProjectId = null;
    private String pendingAlarmProjectTab = null;
    private boolean pendingOpenMusicPlayer = false;
    private String pendingMusicUri = "";
    private String pendingMusicTitle = "";
    private String pendingMusicArtist = "";
    private boolean appPageLoaded = false;
    private static final int REQ_FILE = 1001;
    private static final int REQ_SAVE = 1002;
    private static final int REQ_ZIP_IMPORT = 1003;
    private static final int REQ_BLOG_ZIP_IMPORT = 1009;
    private static final int REQ_STUDIO_BLOG_ZIP_IMPORT = 1012;
    private static final int REQ_BACKUP_DIR = 1004;
    private static final int REQ_AUDIO_PERMISSION = 1005;
    private static final int REQ_NOTIFICATION_PERMISSION = 1006;
    private static final int REQ_PROJECT_MUSIC = 1007;
    private static final int REQ_BLOG_MEDIA = 1011;
    private String blogMediaToken="", blogMediaKind="";
    private BlogVideoServer blogVideoServer;
    private static final int REQ_DELETE_DEVICE_MUSIC = 1008;
    private boolean deviceMusicDeletionPending = false;
    private WebView webView;
    private boolean activityResumed = false;
    private boolean rendererRecoveryPending = false;
    private int surfaceRefreshGeneration = 0;
    private final Object printHtmlLock = new Object();
    private WebView activePdfWebView;
    private StringBuilder pendingPrintHtml = null;
    private String pendingPrintTitle = "";
    private View splashView;
    private long splashStartedAt;
    private volatile boolean appDarkMode = false;
    private ValueCallback<Uri[]> fileCallback;
    private byte[] pendingSaveBytes;
    private String pendingSaveMime = "application/octet-stream";
    private String pendingSaveName = "file";
    private File pendingSaveFile;
    private ZipOutputStream activeZipOut;
    private File activeZipTemp;
    private ZipFile restoreZipFile;
    private File restoreZipTemp;
    private List<ZipEntry> restoreZipEntries = new ArrayList<>();
    private int restoreZipIndex = 0;
    private boolean restoreBlogZip = false;
    private boolean restoreStandaloneBlog = false;
    private String restoreCallback(String suffix) { return (restoreBlogZip ? (restoreStandaloneBlog ? "studioBlogRestore" : "blogZipRestore") : "zipRestore") + suffix; }
    private final Set<String> activeProjectMusicBackupIds = new HashSet<>();
    private File restoreProjectMusicTempDir;
    private String pendingProjectMusicExportId = "";
    private boolean backupFolderChangeOnly = false;
    private boolean nestedStudioBackupMigrationDone = false;
    // v3.0.3: 백업 저장·복원 중복 실행 방지 락 + 검증 상태
    private final java.util.concurrent.atomic.AtomicBoolean backupSaveBusy = new java.util.concurrent.atomic.AtomicBoolean(false);
    private volatile boolean zipRestoreBusy = false;
    private volatile boolean restoreVerifiedPending = false;
    private volatile String lastBackupStartError = "";

    // MP3 experiment branch: playback is owned by a foreground service so it can continue in background.
    private MediaPlayer musicPlayer; // legacy field kept unused for source compatibility with older helper methods.
    private String musicCurrentUri = "";
    private boolean musicPrepared = false;
    private String musicLibraryCache = "[]";
    private boolean musicShuffleMode = false;
    private String musicRepeatMode = "off";
    private String musicAccentColor = "#5d5870";
    private boolean musicAppearanceDark = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        ProjectAlarm.channel(this);
        captureAlarmProjectIntent(getIntent());
        captureMusicNotificationIntent(getIntent());

        // Restore the last selected appearance before the splash is drawn.
        appDarkMode = getSharedPreferences("creative_studio_prefs", MODE_PRIVATE)
                .getBoolean("dark_mode", true);
        int startupBarColor = Color.parseColor(appDarkMode ? "#17171B" : "#E8E5EC");
        getWindow().setStatusBarColor(startupBarColor);
        getWindow().setNavigationBarColor(startupBarColor);
        int startupFlags = getWindow().getDecorView().getSystemUiVisibility();
        if (appDarkMode) {
            startupFlags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (android.os.Build.VERSION.SDK_INT >= 26) startupFlags &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        } else {
            startupFlags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (android.os.Build.VERSION.SDK_INT >= 26) startupFlags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        }
        getWindow().getDecorView().setSystemUiVisibility(startupFlags);

        // Resize the app when the on-screen keyboard opens.
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);

        // Keep the actual WebView inside the Android safe area instead of merely
        // adding padding inside the webpage. This prevents the app header from
        // being drawn underneath the status bar on edge-to-edge devices.
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor(appDarkMode ? "#151519" : "#E8E5EC"));
        getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(Color.parseColor(appDarkMode ? "#151519" : "#E8E5EC")));
        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor(appDarkMode ? "#151519" : "#E8E5EC"));
        // Keep the WebView hidden until its first page is ready. This prevents the native
        // window/WebView background from flashing between launch and the splash screen.
        webView.setAlpha(0f);
        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));

        splashStartedAt = SystemClock.elapsedRealtime();
        LinearLayout splash = new LinearLayout(this);
        splash.setOrientation(LinearLayout.VERTICAL);
        splash.setGravity(android.view.Gravity.CENTER);
        splash.setPadding(dp(28), dp(28), dp(28), dp(28));
        // v2.9.3: 스플래시 배경을 로고 이미지 가장자리 색(#16141b / #f0eef4)과 정확히 맞춰 로고 네모 경계가 보이지 않게 한다.
        splash.setBackgroundColor(Color.parseColor(appDarkMode ? "#16141b" : "#f0eef4"));

        ImageView splashIcon = new ImageView(this);
        splashIcon.setScaleType(ImageView.ScaleType.FIT_CENTER);
        splashIcon.setImageResource(appDarkMode ? R.drawable.splash_logo_dark : R.drawable.splash_logo_light);
        LinearLayout.LayoutParams iconLp = new LinearLayout.LayoutParams(dp(92), dp(92));
        iconLp.bottomMargin = dp(20);
        splash.addView(splashIcon, iconLp);

        TextView splashTitle = new TextView(this);
        splashTitle.setText("창작소 : 내 손안에 이야기");
        splashTitle.setTextColor(Color.parseColor(appDarkMode ? "#F2F1F5" : "#242328"));
        splashTitle.setTextSize(20);
        splashTitle.setTypeface(android.graphics.Typeface.DEFAULT, android.graphics.Typeface.BOLD);
        splashTitle.setGravity(android.view.Gravity.CENTER);
        LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        titleLp.bottomMargin = dp(18);
        splash.addView(splashTitle, titleLp);

        ProgressBar splashProgress = new ProgressBar(this);
        LinearLayout.LayoutParams progressLp = new LinearLayout.LayoutParams(dp(34), dp(34));
        progressLp.bottomMargin = dp(10);
        splash.addView(splashProgress, progressLp);

        TextView splashLoading = new TextView(this);
        splashLoading.setText("불러오는 중…");
        splashLoading.setTextColor(Color.parseColor(appDarkMode ? "#A6A2AD" : "#77737D"));
        splashLoading.setTextSize(13);
        splashLoading.setGravity(android.view.Gravity.CENTER);
        splash.addView(splashLoading);

        splashView = splash;
        root.addView(splash, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);

        root.setOnApplyWindowInsetsListener((v, insets) -> {
            int top;
            int bottom;
            if (android.os.Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars());
                android.graphics.Insets ime = insets.getInsets(WindowInsets.Type.ime());
                top = bars.top;
                // When the keyboard is visible, reserve its full inset so the WebView
                // and any fixed editor modal end above the keyboard.
                bottom = Math.max(bars.bottom, ime.bottom);
            } else {
                top = insets.getSystemWindowInsetTop();
                bottom = insets.getSystemWindowInsetBottom();
            }
            v.setPadding(0, top, 0, bottom);
            return insets;
        });
        root.requestApplyInsets();

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                if (view != webView) return false;
                // A terminated renderer cannot be reused. Keep the same local origin and
                // persisted data by recreating the Activity only in this exceptional case.
                rendererRecoveryPending = true;
                webView = null;
                view.animate().cancel();
                if (view.getParent() instanceof android.view.ViewGroup) {
                    ((android.view.ViewGroup) view.getParent()).removeView(view);
                }
                view.destroy();
                if (activityResumed && !isFinishing() && !isDestroyed()) {
                    new Handler(Looper.getMainLooper()).post(() -> {
                        if (rendererRecoveryPending && activityResumed && !isFinishing() && !isDestroyed()) recreate();
                    });
                }
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, android.webkit.WebResourceRequest request) {
                Uri uri=request.getUrl();String path=uri.getPath();
                if("https".equals(uri.getScheme())&&"creative.local".equalsIgnoreCase(uri.getHost())&&path!=null&&path.matches("/blog-video/[a-f0-9]{64}")){
                    try{return blogVideoResponse(uri,request.getRequestHeaders());}
                    catch(Exception e){return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",new java.util.HashMap<>(),new java.io.ByteArrayInputStream(new byte[0]));}
                }
                return shouldInterceptRequest(view,uri.toString());
            }
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, String url) {
                // index.html is loaded under https://creative.local so existing WebView
                // localStorage keeps the same origin. Serve bundled fonts for that
                // virtual origin instead of changing the page origin (which would
                // make existing app data look missing).
                try {
                    Uri uri = Uri.parse(url);
                    if ("creative.local".equalsIgnoreCase(uri.getHost())) {
                        String path = uri.getPath();
                        if (path != null && !path.contains("..")) {
                            String assetPath = path.substring(1);
                            if (path.startsWith("/fonts/")) {
                                InputStream font = getAssets().open(assetPath);
                                return new WebResourceResponse("font/ttf", null, font);
                            }
                            if (path.startsWith("/styles/") && path.endsWith(".css")) {
                                InputStream css = getAssets().open(assetPath);
                                return new WebResourceResponse("text/css", "UTF-8", css);
                            }
                            if (path.startsWith("/scripts/") && path.endsWith(".js")) {
                                InputStream js = getAssets().open(assetPath);
                                return new WebResourceResponse("application/javascript", "UTF-8", js);
                            }
                            if (path.startsWith("/extras/") && path.endsWith(".css")) {
                                InputStream css = getAssets().open(assetPath);
                                return new WebResourceResponse("text/css", "UTF-8", css);
                            }
                            if (path.startsWith("/extras/") && path.endsWith(".js")) {
                                InputStream js = getAssets().open(assetPath);
                                return new WebResourceResponse("application/javascript", "UTF-8", js);
                            }
                            if (path.startsWith("/extras/") && path.endsWith(".svg")) {
                                InputStream svg = getAssets().open(assetPath);
                                return new WebResourceResponse("image/svg+xml", "UTF-8", svg);
                            }
                            if (path.startsWith("/extras/") && path.endsWith(".wav")) {
                                InputStream wav = getAssets().open(assetPath);
                                return new WebResourceResponse("audio/wav", null, wav);
                            }
                            // v2.9.3: 앱 내부 브랜드 이미지(홈 상단 초승달 로고 등)를 assets/img/ 에서 서빙
                            String lowerPath = path.toLowerCase(java.util.Locale.US);
                            if (lowerPath.startsWith("/img/") && (lowerPath.endsWith(".png") || lowerPath.endsWith(".webp") || lowerPath.endsWith(".jpg") || lowerPath.endsWith(".jpeg"))) {
                                InputStream img = getAssets().open(assetPath);
                                String mime = lowerPath.endsWith(".png") ? "image/png" : (lowerPath.endsWith(".webp") ? "image/webp" : "image/jpeg");
                                return new WebResourceResponse(mime, null, img);
                            }
                        }
                    }
                } catch (Exception ignored) { }
                return super.shouldInterceptRequest(view, url);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (view != webView || isDestroyed()) return;
                // Load the optional menu only after the main document has finished.
                // Never block or rewrite the original startup HTML.
                if (url != null && url.startsWith("https://creative.local/")) {
                    appPageLoaded = true;
                    openPendingAlarmProject();
                    openPendingMusicPlayer();
                    try (InputStream videoMenu = getAssets().open("extras/video-library-menu.js");
                         ByteArrayOutputStream videoMenuBytes = new ByteArrayOutputStream()) {
                        byte[] chunk = new byte[4096];
                        int count;
                        while ((count = videoMenu.read(chunk)) != -1) videoMenuBytes.write(chunk, 0, count);
                        String menuSource = videoMenuBytes.toString("UTF-8");
                        view.evaluateJavascript(menuSource, null);
                    } catch (Exception e) {
                        android.util.Log.e("CreativeVideoLibrary", "Unable to initialize video menu", e);
                    }
                }

                long elapsed = SystemClock.elapsedRealtime() - splashStartedAt;
                long delay = Math.max(0L, 1400L - elapsed);
                new Handler(Looper.getMainLooper()).postDelayed(() -> {
                    if (view != webView || isFinishing() || isDestroyed()) return;
                    if (splashView != null && splashView.getParent() != null) {
                        final View fadingSplash = splashView;
                        // WebView has stayed hidden behind the splash since creation.
                        webView.setScaleX(0.992f);
                        webView.setScaleY(0.992f);
                        webView.animate()
                                .alpha(1f)
                                .scaleX(1f)
                                .scaleY(1f)
                                .setDuration(320L)
                                .setInterpolator(new android.view.animation.DecelerateInterpolator())
                                .start();
                        fadingSplash.animate()
                                .alpha(0f)
                                .setDuration(280L)
                                .setInterpolator(new android.view.animation.DecelerateInterpolator())
                                .withEndAction(() -> {
                                    if (fadingSplash.getParent() != null) {
                                        ((FrameLayout) fadingSplash.getParent()).removeView(fadingSplash);
                                    }
                                })
                                .start();
                    }
                    splashView = null;
                }, delay);
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onJsAlert(WebView view, String url, String message, JsResult result) {
                showAppDialog(message, result, false);
                return true;
            }

            @Override
            public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
                showAppDialog(message, result, true);
                return true;
            }

            @Override
            public boolean onJsPrompt(WebView view, String url, String message, String defaultValue, android.webkit.JsPromptResult result) {
                showPromptDialog(message, defaultValue, result);
                return true;
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent intent;
                try {
                    intent = params.createIntent();
                } catch (Exception e) {
                    intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType("*/*");
                    intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                }
                try {
                    startActivityForResult(intent, REQ_FILE);
                } catch (Exception e) {
                    fileCallback.onReceiveValue(null);
                    fileCallback = null;
                }
                return true;
            }
        });

        webView.addJavascriptInterface(new NativeBridge(), "Android");
        loadLocalApp();
    }


    @Override
    protected void onPause() {
        super.onPause();
        activityResumed = false;
        ++surfaceRefreshGeneration;
        // v3.0.1: webView.onPause()는 WebView 렌더링 표면을 해제해, 백그라운드 복귀 직후 새로 만든 화면(백업·설정·모달 등)이
        // 다시 그려지지 않고 검은 화면으로 남는 원인이 된다. onPause에서는 호출하지 않고 onResume의 onResume()+refreshWebViewSurface()로만 복귀를 처리한다.
        // Native background playback is owned by MusicPlaybackService.
    }

    @Override
    protected void onResume() {
        super.onResume();
        activityResumed = true;
        if (rendererRecoveryPending) {
            if (!isFinishing() && !isDestroyed()) recreate();
            return;
        }
        if (webView != null) {
            // onPause()에서 표면을 해제하지 않으므로, 복귀 시에는 타이머 재개와 강제 재페인트만 수행한다.
            webView.onResume();
            refreshWebViewSurface();
        }
        evalJs("window.syncNativeMusicState&&window.syncNativeMusicState()");
        openPendingAlarmProject();
        openPendingMusicPlayer();
        if (android.os.Build.VERSION.SDK_INT >= 31) ProjectAlarm.restore(this);
    }

    private void refreshWebViewSurface() {
        final WebView view = webView;
        if (view == null || !activityResumed || isFinishing() || isDestroyed()) return;
        final int generation = ++surfaceRefreshGeneration;
        Runnable redraw = () -> {
            if (generation != surfaceRefreshGeneration || view != webView ||
                    !activityResumed || isFinishing() || isDestroyed()) return;
            if (splashView == null) {
                view.animate().cancel();
                view.setAlpha(1f);
                view.setScaleX(1f);
                view.setScaleY(1f);
            }
            view.setBackgroundColor(Color.parseColor(appDarkMode ? "#151519" : "#E8E5EC"));
            view.setVisibility(View.VISIBLE);
            view.requestLayout();
            if (view.getParent() instanceof View) ((View) view.getParent()).requestLayout();
            view.invalidate();
            view.postInvalidateOnAnimation();
            if (view.getParent() instanceof View) ((View) view.getParent()).invalidate();
            view.evaluateJavascript("(function(){try{window.syncVisualViewport&&window.syncVisualViewport();window.refreshStandaloneMemoViewport&&window.refreshStandaloneMemoViewport();window.refreshBlogViewport&&window.refreshBlogViewport();window.studioRecoverVisibleScreen&&window.studioRecoverVisibleScreen();}catch(e){}})()", null);
            // v3.0.1: 작업공간 상세·전역 화면(더보기/백업·복원/권한 설정)·모달까지 모든 표면의 복귀 보호(빈 화면 복구·페인트 강제)를
            // 앞 호출과 따로 실행해 한쪽 스크립트 오류가 있어도 검은 화면 복구가 항상 돌게 한다. studioResumeRepair는 hidden 상태여도 강제 실행된다.
            view.evaluateJavascript("(function(){try{window.studioResumeRepair?window.studioResumeRepair():window.studioRecoverVisibleScreen&&window.studioRecoverVisibleScreen();}catch(e){}})()", null);
        };
        view.post(redraw);
        view.postDelayed(redraw, 120L);
        view.postDelayed(redraw, 350L);
        view.postDelayed(redraw, 800L);
        if (android.os.Build.VERSION.SDK_INT >= 23) {
            view.postVisualStateCallback(SystemClock.uptimeMillis(), new WebView.VisualStateCallback() {
                @Override public void onComplete(long requestId) {
                    if (generation == surfaceRefreshGeneration && view == webView && activityResumed) {
                        view.invalidate();
                        view.postInvalidateOnAnimation();
                        if (view.getParent() instanceof View) ((View) view.getParent()).postInvalidateOnAnimation();
                    }
                }
            });
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) refreshWebViewSurface();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        captureAlarmProjectIntent(intent);
        captureMusicNotificationIntent(intent);
        openPendingAlarmProject();
        openPendingMusicPlayer();
    }

    /** v3.1.0: 프로젝트 알림 탭 → 해당 프로젝트 개요 이동에 필요한 projectId·탭 정보를 intent extra에서 읽는다. */
    private void captureAlarmProjectIntent(Intent intent) {
        if (intent == null) return;
        String id = intent.getStringExtra("alarm_project_id");
        if (id == null || id.isEmpty()) id = intent.getStringExtra("open_project_id");
        if (id == null || id.isEmpty()) id = intent.getStringExtra("project_id");
        if (id == null || id.isEmpty()) return;
        pendingAlarmProjectId = id;
        String tab = intent.getStringExtra("open_project_tab");
        pendingAlarmProjectTab = (tab == null || tab.isEmpty()) ? "overview" : tab;
    }

    private void captureMusicNotificationIntent(Intent intent) {
        if (intent == null) return;
        if (intent.getBooleanExtra("open_music_player", false)) {
            pendingOpenMusicPlayer = true;
            pendingMusicUri = intent.getStringExtra("music_uri") == null ? "" : intent.getStringExtra("music_uri");
            pendingMusicTitle = intent.getStringExtra("music_title") == null ? "" : intent.getStringExtra("music_title");
            pendingMusicArtist = intent.getStringExtra("music_artist") == null ? "" : intent.getStringExtra("music_artist");
            intent.removeExtra("open_music_player");
        }
    }

    private void openPendingMusicPlayer() {
        if (!pendingOpenMusicPlayer || webView == null || !appPageLoaded) return;
        String uri = pendingMusicUri == null ? "" : pendingMusicUri;
        String title = pendingMusicTitle == null ? "" : pendingMusicTitle;
        String artist = pendingMusicArtist == null ? "" : pendingMusicArtist;
        pendingOpenMusicPlayer = false;
        pendingMusicUri = "";
        pendingMusicTitle = "";
        pendingMusicArtist = "";
        evalJs("(function retryMusicPlayer(n){if(window.openMusicPlayerFromNotification){window.openMusicPlayerFromNotification("
                + JSONObject.quote(uri) + "," + JSONObject.quote(title) + "," + JSONObject.quote(artist)
                + ");}else if(n<30){setTimeout(function(){retryMusicPlayer(n+1)},200)}})(0)");
    }

    private void openPendingAlarmProject() {
        if (pendingAlarmProjectId == null || webView == null || !appPageLoaded) return;
        String id = pendingAlarmProjectId;
        String tab = pendingAlarmProjectTab == null || pendingAlarmProjectTab.isEmpty() ? "overview" : pendingAlarmProjectTab;
        pendingAlarmProjectId = null;
        pendingAlarmProjectTab = null;
        String quoted = JSONObject.quote(id);
        String tabQuoted = JSONObject.quote(tab);
        // v3.1.0: 프로젝트 알림이면 {tab:'overview', source:'notification'}을 함께 넘겨 창작 프로젝트 개요로 바로 이동한다.
        evalJs("(function retryAlarmProject(n){if(window.openAlarmProjectFromNotification){try{window.openAlarmProjectFromNotification(" + quoted + ",{tab:" + tabQuoted + ",source:'notification'});}catch(e){}}else if(n<30){setTimeout(function(){retryAlarmProject(n+1)},200)}})(0)");
    }

    @Override
    protected void onDestroy() {
        // Do not stop MusicPlaybackService here; playback must survive Activity destruction/backgrounding.
        releaseMusicPlayer();
        synchronized(this){if(blogVideoServer!=null){blogVideoServer.close();blogVideoServer=null;}}
        super.onDestroy();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_PROJECT_ALARM_NOTIFICATION) {
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            evalJs("window.onProjectAlarmNotificationPermission&&window.onProjectAlarmNotificationPermission(" + granted + ")");
        } else if (requestCode == REQ_AUDIO_PERMISSION) {
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            evalJs("window.onMusicPermissionResult&&window.onMusicPermissionResult(" + (granted ? "true" : "false") + ")");
        } else if (requestCode == REQ_NOTIFICATION_PERMISSION) {
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            // v3.0.2: 첫 실행 권한 설정 화면(새 이름)과 음악 알림(기존 이름) 콜백 모두 갱신
            evalJs("window.onNotificationPermissionResult&&window.onNotificationPermissionResult(" + (granted ? "true" : "false") + ");window.onMusicNotificationPermissionResult&&window.onMusicNotificationPermissionResult(" + (granted ? "true" : "false") + ")");
        }
    }

    private boolean hasAudioPermission() {
        if (android.os.Build.VERSION.SDK_INT >= 33) {
            return checkSelfPermission(Manifest.permission.READ_MEDIA_AUDIO) == PackageManager.PERMISSION_GRANTED;
        }
        return checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED;
    }

    private void requestAudioPermission() {
        runOnUiThread(() -> {
            if (hasAudioPermission()) {
                evalJs("window.onMusicPermissionResult&&window.onMusicPermissionResult(true)");
                return;
            }
            if (android.os.Build.VERSION.SDK_INT >= 33) {
                requestPermissions(new String[]{Manifest.permission.READ_MEDIA_AUDIO}, REQ_AUDIO_PERMISSION);
            } else {
                requestPermissions(new String[]{Manifest.permission.READ_EXTERNAL_STORAGE}, REQ_AUDIO_PERMISSION);
            }
        });
    }

    private String queryMusicLibraryJson() {
        JSONArray out = new JSONArray();
        if (!hasAudioPermission()) return out.toString();
        Uri collection = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;
        String[] projection = new String[]{
                MediaStore.Audio.Media._ID,
                MediaStore.Audio.Media.TITLE,
                MediaStore.Audio.Media.ARTIST,
                MediaStore.Audio.Media.DURATION,
                MediaStore.Audio.Media.MIME_TYPE,
                MediaStore.Audio.Media.DISPLAY_NAME,
                MediaStore.Audio.Media.DATE_ADDED
        };
        String selection = MediaStore.Audio.Media.IS_MUSIC + "!=0";
        String sort = MediaStore.Audio.Media.TITLE + " COLLATE NOCASE ASC";
        try (Cursor c = getContentResolver().query(collection, projection, selection, null, sort)) {
            if (c == null) return out.toString();
            int idCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media._ID);
            int titleCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE);
            int artistCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST);
            int durCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION);
            int mimeCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.MIME_TYPE);
            int nameCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.DISPLAY_NAME);
            int addedCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.DATE_ADDED);
            while (c.moveToNext()) {
                long id = c.getLong(idCol);
                String title = c.getString(titleCol);
                String artist = c.getString(artistCol);
                long duration = c.getLong(durCol);
                String mime = c.getString(mimeCol);
                String name = c.getString(nameCol);
                String low = name == null ? "" : name.toLowerCase(java.util.Locale.ROOT);
                boolean extOk = low.endsWith(".mp3") || low.endsWith(".m4a") || low.endsWith(".aac") ||
                        low.endsWith(".ogg") || low.endsWith(".wav") || low.endsWith(".flac");
                boolean mimeOk = mime != null && (mime.startsWith("audio/"));
                if (!extOk && !mimeOk) continue;
                try {
                    JSONObject o = new JSONObject();
                    o.put("id", id);
                    o.put("title", (title == null || title.trim().isEmpty()) ? (name == null ? "제목 없음" : name) : title);
                    o.put("artist", (artist == null || "<unknown>".equalsIgnoreCase(artist)) ? "" : artist);
                    o.put("duration", Math.max(0, duration));
                    o.put("dateAdded", Math.max(0, c.getLong(addedCol)));
                    o.put("mime", mime == null ? "" : mime);
                    o.put("uri", Uri.withAppendedPath(collection, String.valueOf(id)).toString());
                    out.put(o);
                } catch (Exception ignored) { }
            }
        } catch (Exception ignored) { }
        musicLibraryCache = out.toString();
        return musicLibraryCache;
    }

    private void sendMusicService(Intent intent, boolean foregroundStart) {
        if (intent == null) return;
        try {
            if (foregroundStart && android.os.Build.VERSION.SDK_INT >= 26) startForegroundService(intent);
            else startService(intent);
        } catch (Exception ignored) { }
    }

    private Intent musicServiceIntent(String action) {
        return new Intent(MainActivity.this, MusicPlaybackService.class).setAction(action);
    }

    private void startMusicInService(String uri) {
        if (uri == null || uri.trim().isEmpty()) return;
        Intent i = musicServiceIntent(MusicPlaybackService.ACTION_PLAY_URI)
                .putExtra("uri", uri)
                .putExtra("playlist", musicLibraryCache)
                .putExtra("shuffle", musicShuffleMode)
                .putExtra("repeat", musicRepeatMode)
                .putExtra("color", musicAccentColor)
                .putExtra("dark", musicAppearanceDark);
        sendMusicService(i, true);
    }

    private void releaseMusicPlayer() {
        musicPrepared = false;
        if (musicPlayer != null) {
            try { musicPlayer.stop(); } catch (Exception ignored) { }
            try { musicPlayer.release(); } catch (Exception ignored) { }
            musicPlayer = null;
        }
    }

    private void playMusicUri(String uriText) {
        if (uriText == null || uriText.trim().isEmpty()) return;
        runOnUiThread(() -> {
            try {
                releaseMusicPlayer();
                musicCurrentUri = uriText;
                musicPlayer = new MediaPlayer();
                musicPlayer.setDataSource(MainActivity.this, Uri.parse(uriText));
                musicPlayer.setOnPreparedListener(mp -> {
                    musicPrepared = true;
                    mp.start();
                    evalJs("window.onNativeMusicState&&window.onNativeMusicState(true)");
                });
                musicPlayer.setOnCompletionListener(mp -> {
                    evalJs("window.onNativeMusicEnded&&window.onNativeMusicEnded()");
                });
                musicPlayer.setOnErrorListener((mp, what, extra) -> {
                    musicPrepared = false;
                    evalJs("window.onNativeMusicError&&window.onNativeMusicError()");
                    return true;
                });
                musicPlayer.prepareAsync();
            } catch (Exception e) {
                releaseMusicPlayer();
                evalJs("window.onNativeMusicError&&window.onNativeMusicError()");
            }
        });
    }

    private void pauseMusicInternal(boolean notifyJs) {
        runOnUiThread(() -> {
            if (musicPlayer != null && musicPrepared) {
                try { if (musicPlayer.isPlaying()) musicPlayer.pause(); } catch (Exception ignored) { }
            }
            if (notifyJs) evalJs("window.onNativeMusicState&&window.onNativeMusicState(false)");
        });
    }


    private int dp(float value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private android.graphics.Typeface appDialogTypeface() {
        String key = getSharedPreferences("creative_studio_prefs", MODE_PRIVATE).getString("viewer_font", "system");
        try {
            switch (key == null ? "system" : key) {
                case "mono": return android.graphics.Typeface.createFromAsset(getAssets(), "fonts/BMKkubulimTTF.ttf");
                case "light": return android.graphics.Typeface.createFromAsset(getAssets(), "fonts/Cafe24Oneprettynight-v2.0.ttf");
                case "condensed": return android.graphics.Typeface.createFromAsset(getAssets(), "fonts/HangeulNuriR.ttf");
                case "serif": return android.graphics.Typeface.create("serif", android.graphics.Typeface.NORMAL);
                default: return android.graphics.Typeface.create("sans-serif", android.graphics.Typeface.NORMAL);
            }
        } catch (Exception e) {
            return android.graphics.Typeface.DEFAULT;
        }
    }

    private void applyDialogFont(View view, android.graphics.Typeface typeface) {
        if (view == null || typeface == null) return;
        if (view instanceof TextView) {
            TextView t = (TextView) view;
            int style = t.getTypeface() == null ? android.graphics.Typeface.NORMAL : t.getTypeface().getStyle();
            t.setTypeface(typeface, style);
        }
        if (view instanceof android.view.ViewGroup) {
            android.view.ViewGroup group = (android.view.ViewGroup) view;
            for (int i = 0; i < group.getChildCount(); i++) applyDialogFont(group.getChildAt(i), typeface);
        }
    }

    private void styleAppDialogButton(android.widget.Button button, int fill, int ink, int line) {
        if (button == null) return;
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(fill);
        bg.setCornerRadius(dp(12));
        bg.setStroke(dp(1), line);
        button.setBackground(bg);
        button.setTextColor(ink);
        button.setAllCaps(false);
        button.setMinHeight(dp(46));
        button.setPadding(dp(16), 0, dp(16), 0);
    }

    private void styleAppDialogFrame(AlertDialog dialog, boolean dark, int surface, int line) {
        if (dialog.getWindow() != null) {
            GradientDrawable bg = new GradientDrawable();
            bg.setColor(surface);
            bg.setCornerRadius(dp(22));
            bg.setStroke(dp(1), line);
            dialog.getWindow().setBackgroundDrawable(bg);
            dialog.getWindow().getDecorView().setPadding(dp(8), dp(4), dp(8), dp(6));
        }
        View decor = dialog.getWindow() != null ? dialog.getWindow().getDecorView() : null;
        applyDialogFont(decor, appDialogTypeface());
    }

    private void showAppDialog(String message, JsResult result, boolean confirmDialog) {
        // JS confirm()/alert() pauses the WebView JavaScript thread, so never call
        // evaluateJavascript() from here. The current theme is cached by setSystemBars().
        runOnUiThread(() -> {
            boolean dark = appDarkMode;
            int surface = Color.parseColor(dark ? "#1D1C22" : "#F4F1F6");
            int text = Color.parseColor(dark ? "#F2F1F5" : "#242328");
            int muted = Color.parseColor(dark ? "#C5C1CA" : "#706B75");
            int line = Color.parseColor(dark ? "#35333C" : "#E5E2DF");
            int accent = Color.parseColor(dark ? "#786C94" : "#5D5870");
            int secondary = Color.parseColor(dark ? "#292830" : "#EFEDE9");

            AlertDialog.Builder builder = new AlertDialog.Builder(MainActivity.this)
                    .setMessage(message == null ? "" : message)
                    .setPositiveButton("확인", (dialog, which) -> result.confirm());
            if (confirmDialog) {
                builder.setNegativeButton("취소", (dialog, which) -> result.cancel());
            }

            AlertDialog dialog = builder.create();
            dialog.setCanceledOnTouchOutside(false);
            dialog.setOnCancelListener(d -> {
                if (confirmDialog) result.cancel();
                else result.confirm();
            });
            dialog.setOnShowListener(d -> {
                styleAppDialogFrame(dialog, dark, surface, line);
                TextView msg = dialog.findViewById(android.R.id.message);
                if (msg != null) {
                    msg.setTextColor(text);
                    msg.setTextSize(16);
                    msg.setLineSpacing(0f, 1.2f);
                    msg.setPadding(dp(24), dp(22), dp(24), dp(14));
                    applyDialogFont(msg, appDialogTypeface());
                }
                styleAppDialogButton(dialog.getButton(AlertDialog.BUTTON_POSITIVE), accent, Color.WHITE, line);
                if (confirmDialog) {
                    styleAppDialogButton(dialog.getButton(AlertDialog.BUTTON_NEGATIVE), secondary, text, line);
                }
                View posParent = (View) dialog.getButton(AlertDialog.BUTTON_POSITIVE).getParent();
                if (posParent instanceof LinearLayout) {
                    LinearLayout bar = (LinearLayout) posParent;
                    bar.setPadding(dp(18), dp(6), dp(18), dp(16));
                    android.widget.Button pos = dialog.getButton(AlertDialog.BUTTON_POSITIVE);
                    android.widget.Button neg = confirmDialog ? dialog.getButton(AlertDialog.BUTTON_NEGATIVE) : null;
                    pos.setLayoutParams(new LinearLayout.LayoutParams(0, dp(46), 1f));
                    if (neg != null) {
                        neg.setLayoutParams(new LinearLayout.LayoutParams(0, dp(46), 1f));
                        LinearLayout.LayoutParams negLp = (LinearLayout.LayoutParams) neg.getLayoutParams();
                        negLp.setMargins(0, 0, dp(6), 0); neg.setLayoutParams(negLp);
                        LinearLayout.LayoutParams posLp = (LinearLayout.LayoutParams) pos.getLayoutParams();
                        posLp.setMargins(dp(6), 0, 0, 0); pos.setLayoutParams(posLp);
                    }
                }
                dialog.getButton(AlertDialog.BUTTON_POSITIVE).setTextColor(Color.WHITE);
                if (confirmDialog) dialog.getButton(AlertDialog.BUTTON_NEGATIVE).setTextColor(text);
            });
            dialog.show();
        });
    }

    private void showPromptDialog(String message, String defaultValue, android.webkit.JsPromptResult result) {
        // Android WebView has no default onJsPrompt override here; without this the system's
        // plain white prompt appears. Same dark/light frame + app font as alert/confirm.
        runOnUiThread(() -> {
            boolean dark = appDarkMode;
            int surface = Color.parseColor(dark ? "#1D1C22" : "#F4F1F6");
            int field = Color.parseColor(dark ? "#2A2931" : "#FFFFFF");
            int text = Color.parseColor(dark ? "#F2F1F5" : "#242328");
            int muted = Color.parseColor(dark ? "#C5C1CA" : "#706B75");
            int line = Color.parseColor(dark ? "#35333C" : "#E5E2DF");
            int accent = Color.parseColor(dark ? "#786C94" : "#5D5870");
            int secondary = Color.parseColor(dark ? "#292830" : "#EFEDE9");
            int fieldBorder = Color.parseColor(dark ? "#3B3947" : "#D9D2E4");

            android.widget.EditText input = new android.widget.EditText(MainActivity.this);
            input.setSingleLine(true);
            input.setText(defaultValue == null ? "" : defaultValue);
            input.setSelection(input.getText().length());
            input.setTextColor(text);
            input.setHintTextColor(muted);
            input.setTextSize(15);
            GradientDrawable fieldBg = new GradientDrawable();
            fieldBg.setColor(field);
            fieldBg.setCornerRadius(dp(12));
            fieldBg.setStroke(dp(1), fieldBorder);
            input.setBackground(fieldBg);
            input.setPadding(dp(14), dp(12), dp(14), dp(12));

            LinearLayout box = new LinearLayout(MainActivity.this);
            box.setOrientation(LinearLayout.VERTICAL);
            box.setPadding(dp(22), dp(10), dp(22), dp(6));
            TextView label = new TextView(MainActivity.this);
            label.setText(message == null ? "" : message);
            label.setTextColor(text);
            label.setTextSize(15);
            label.setLineSpacing(0f, 1.2f);
            label.setPadding(dp(2), dp(8), dp(2), dp(12));
            box.addView(label);
            box.addView(input, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

            AlertDialog dialog = new AlertDialog.Builder(MainActivity.this)
                    .setView(box)
                    .setPositiveButton("확인", (d, which) -> result.confirm(input.getText().toString()))
                    .setNegativeButton("취소", (d, which) -> result.cancel())
                    .create();
            dialog.setCanceledOnTouchOutside(false);
            dialog.setOnCancelListener(d -> result.cancel());
            dialog.setOnShowListener(d -> {
                styleAppDialogFrame(dialog, dark, surface, line);
                styleAppDialogButton(dialog.getButton(AlertDialog.BUTTON_POSITIVE), accent, Color.WHITE, line);
                styleAppDialogButton(dialog.getButton(AlertDialog.BUTTON_NEGATIVE), secondary, text, line);
                View posParent = (View) dialog.getButton(AlertDialog.BUTTON_POSITIVE).getParent();
                if (posParent instanceof LinearLayout) {
                    LinearLayout bar = (LinearLayout) posParent;
                    bar.setPadding(dp(18), dp(6), dp(18), dp(16));
                    android.widget.Button pos = dialog.getButton(AlertDialog.BUTTON_POSITIVE);
                    android.widget.Button neg = dialog.getButton(AlertDialog.BUTTON_NEGATIVE);
                    pos.setLayoutParams(new LinearLayout.LayoutParams(0, dp(46), 1f));
                    neg.setLayoutParams(new LinearLayout.LayoutParams(0, dp(46), 1f));
                    LinearLayout.LayoutParams negLp = (LinearLayout.LayoutParams) neg.getLayoutParams();
                    negLp.setMargins(0, 0, dp(6), 0); neg.setLayoutParams(negLp);
                    LinearLayout.LayoutParams posLp = (LinearLayout.LayoutParams) pos.getLayoutParams();
                    posLp.setMargins(dp(6), 0, 0, 0); pos.setLayoutParams(posLp);
                }
            });
            dialog.show();
            input.requestFocus();
        });
    }

    private void loadLocalApp() {
        try (InputStream in = getAssets().open("index.html"); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int n;
            while ((n = in.read(buffer)) >= 0) out.write(buffer, 0, n);
            String html = out.toString("UTF-8");
            // Detachable video library menu; all library data remains outside project backups.
            // Video menu injection disabled pending startup compatibility fix.
            webView.loadDataWithBaseURL("https://creative.local/", html, "text/html", "UTF-8", null);
        } catch (Exception e) {
            webView.loadData("<h2>창작소를 불러오지 못했습니다.</h2>", "text/html", "UTF-8");
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (webView == null) return;
        webView.evaluateJavascript("(window.handleNativeBack?window.handleNativeBack():'exit')", value -> {
            if (value == null || value.contains("exit")) {
                showExitConfirmation();
            }
        });
    }

    private void showExitConfirmation() {
        if (isFinishing()) return;

        boolean dark = appDarkMode;
        int surface = Color.parseColor(dark ? "#1D1C22" : "#F4F1F6");
        int text = Color.parseColor(dark ? "#F2F1F5" : "#242328");
        int muted = Color.parseColor(dark ? "#C5C1CA" : "#706B75");
        int line = Color.parseColor(dark ? "#35333C" : "#E5E2DF");
        int accent = Color.parseColor(dark ? "#786C94" : "#5D5870");
        int secondary = Color.parseColor(dark ? "#292830" : "#EFEDE9");

        AlertDialog dialog = new AlertDialog.Builder(this)
                .setTitle("앱 종료")
                .setMessage("앱을 종료하시겠습니까?")
                .setNegativeButton("아니오", null)
                .setPositiveButton("예", (d, which) -> {
                    // Finish the task, not just the current WebView history. The next launch
                    // creates a fresh Activity, shows the splash, then starts at project list.
                    if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.LOLLIPOP) {
                        finishAndRemoveTask();
                    } else {
                        finish();
                    }
                })
                .create();

        dialog.setCanceledOnTouchOutside(false);
        dialog.setOnShowListener(d -> {
            if (dialog.getWindow() != null) {
                GradientDrawable bg = new GradientDrawable();
                bg.setColor(surface);
                bg.setCornerRadius(dp(22));
                bg.setStroke(dp(1), line);
                dialog.getWindow().setBackgroundDrawable(bg);
                dialog.getWindow().getDecorView().setPadding(dp(8), dp(4), dp(8), dp(6));
            }

            int titleId = getResources().getIdentifier("alertTitle", "id", "android");
            TextView title = titleId != 0 ? dialog.findViewById(titleId) : null;
            if (title != null) {
                title.setTextColor(text);
                title.setTextSize(19);
            }
            View exitDecor = dialog.getWindow() != null ? dialog.getWindow().getDecorView() : null;
            applyDialogFont(exitDecor, appDialogTypeface());

            TextView msg = dialog.findViewById(android.R.id.message);
            if (msg != null) {
                msg.setTextColor(muted);
                msg.setTextSize(15);
                msg.setLineSpacing(0f, 1.2f);
            }

            android.widget.Button noButton = dialog.getButton(AlertDialog.BUTTON_NEGATIVE);
            android.widget.Button yesButton = dialog.getButton(AlertDialog.BUTTON_POSITIVE);

            GradientDrawable noBg = new GradientDrawable();
            noBg.setColor(secondary);
            noBg.setCornerRadius(dp(12));
            noBg.setStroke(dp(1), line);
            noButton.setBackground(noBg);
            noButton.setTextColor(text);
            noButton.setAllCaps(false);
            noButton.setMinHeight(dp(46));
            noButton.setPadding(dp(18), 0, dp(18), 0);

            GradientDrawable yesBg = new GradientDrawable();
            yesBg.setColor(accent);
            yesBg.setCornerRadius(dp(12));
            yesButton.setBackground(yesBg);
            yesButton.setTextColor(Color.WHITE);
            yesButton.setAllCaps(false);
            yesButton.setMinHeight(dp(46));
            yesButton.setPadding(dp(22), 0, dp(22), 0);

            View parent = (View) yesButton.getParent();
            if (parent instanceof LinearLayout) {
                LinearLayout buttonBar = (LinearLayout) parent;
                buttonBar.setPadding(dp(18), dp(8), dp(18), dp(16));
                noButton.setLayoutParams(new LinearLayout.LayoutParams(0, dp(46), 1f));
                yesButton.setLayoutParams(new LinearLayout.LayoutParams(0, dp(46), 1f));
                LinearLayout.LayoutParams noLp = (LinearLayout.LayoutParams) noButton.getLayoutParams();
                noLp.setMargins(0, 0, dp(6), 0);
                noButton.setLayoutParams(noLp);
                LinearLayout.LayoutParams yesLp = (LinearLayout.LayoutParams) yesButton.getLayoutParams();
                yesLp.setMargins(dp(6), 0, 0, 0);
                yesButton.setLayoutParams(yesLp);
            }
        });
        dialog.show();
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE) {
            if (fileCallback == null) return;
            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    int count = data.getClipData().getItemCount();
                    results = new Uri[count];
                    for (int i = 0; i < count; i++) results[i] = data.getClipData().getItemAt(i).getUri();
                } else if (data.getData() != null) {
                    results = new Uri[]{data.getData()};
                }
            }
            fileCallback.onReceiveValue(results);
            fileCallback = null;
        } else if (requestCode == REQ_DELETE_DEVICE_MUSIC) {
            deviceMusicDeletionPending = false;
            musicLibraryCache = "[]";
            boolean deleted = resultCode == RESULT_OK;
            evalJs("window.onDeviceMusicDeleted&&window.onDeviceMusicDeleted(" + deleted + "," + JSONObject.quote(deleted ? "휴대폰에서 선택한 음악이 삭제되었습니다." : "휴대폰 파일 삭제가 취소되었습니다.") + ")");
        } else if (requestCode == REQ_BLOG_MEDIA) {
            final String token=blogMediaToken,kind=blogMediaKind;blogMediaToken="";blogMediaKind="";
            if(resultCode==RESULT_OK&&data!=null&&data.getData()!=null) importBlogMediaAsync(data.getData(),kind,token);
            else blogMediaFailed(token,"");
        } else if (requestCode == REQ_PROJECT_MUSIC) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                final Uri uri = data.getData();
                try {
                    final int flags = data.getFlags() & (Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                    try { getContentResolver().takePersistableUriPermission(uri, flags); } catch (Exception ignored) { }
                    new Thread(() -> {
                        try {
                            JSONObject meta = importProjectMusicUri(uri);
                            evalJs("window.onProjectMusicFilePicked&&window.onProjectMusicFilePicked(" + JSONObject.quote(meta.toString()) + ")");
                        } catch (Exception e) {
                            evalJs("window.onProjectMusicFilePickFailed&&window.onProjectMusicFilePickFailed(" + JSONObject.quote(e.getMessage()==null?"음악 파일을 가져오지 못했습니다.":e.getMessage()) + ")");
                        }
                    }).start();
                } catch (Exception e) { evalJs("window.onProjectMusicFilePickFailed&&window.onProjectMusicFilePickFailed('음악 파일을 가져오지 못했습니다.')"); }
            }
        } else if (requestCode == REQ_SAVE) {
            boolean savedZip = false, savedMusic = false;
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                if (pendingSaveFile != null && pendingSaveFile.exists()) {
                    try (InputStream in = new FileInputStream(pendingSaveFile);
                         OutputStream out = getContentResolver().openOutputStream(data.getData(), "wt")) {
                        if (out != null) {
                            byte[] buffer = new byte[256 * 1024];
                            int n;
                            while ((n = in.read(buffer)) >= 0) out.write(buffer, 0, n);
                            out.flush();savedZip = pendingProjectMusicExportId.isEmpty();savedMusic=!savedZip;
                        }
                    } catch (Exception ignored) { }
                } else if (pendingSaveBytes != null) {
                    try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                        if (out != null) out.write(pendingSaveBytes);
                    } catch (Exception ignored) { }
                }
            }
            if (savedZip && data != null && data.getData() != null) {
                try {
                    Uri savedUri = data.getData();
                    final int flags = data.getFlags() & (Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                    try { getContentResolver().takePersistableUriPermission(savedUri, flags); } catch (Exception ignored) { }
                    getSharedPreferences("creative_studio_prefs", MODE_PRIVATE).edit()
                            .putString("default_zip_backup_uri", savedUri.toString()).apply();
                } catch (Exception ignored) { }
            }
            if (savedMusic && resultCode == RESULT_OK && data != null && data.getData() != null) {
                final String exportedId = pendingProjectMusicExportId; final Uri exported = data.getData(); final String exportedUri = exported.toString();
                try { final int pf=data.getFlags() & (Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION); getContentResolver().takePersistableUriPermission(exported,pf); } catch(Exception ignored){}
                evalJs("window.onProjectMusicExported&&window.onProjectMusicExported(" + JSONObject.quote(exportedId) + "," + JSONObject.quote(exportedUri) + ")");
            }
            if(!pendingProjectMusicExportId.isEmpty()&&resultCode==RESULT_OK&&!savedMusic)android.widget.Toast.makeText(this,"음악 저장에 실패했습니다.",android.widget.Toast.LENGTH_LONG).show();
            if(savedMusic)android.widget.Toast.makeText(this,"음악을 기기에 저장했습니다.",android.widget.Toast.LENGTH_SHORT).show();
            pendingProjectMusicExportId = "";
            if (pendingSaveFile != null) {
                try { pendingSaveFile.delete(); } catch (Exception ignored) { }
                pendingSaveFile = null;
            }
            pendingSaveBytes = null;
            if (savedZip) evalJs("window.zipBackupSaved&&window.zipBackupSaved()");
        } else if (requestCode == REQ_BACKUP_DIR) {
            final boolean changeOnly = backupFolderChangeOnly;
            backupFolderChangeOnly = false;
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                final Uri treeUri = data.getData();
                try {
                    final int flags = data.getFlags() & (Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                    getContentResolver().takePersistableUriPermission(treeUri, flags);
                    // 선택한 폴더가 창작소면 그 폴더를, 아니면 그 안에 창작소 하위 폴더를 만들어 루트로 쓴다.
                    ensureBackupSubfolderDocId(treeUri, "전체 백업");
                    ensureBackupSubfolderDocId(treeUri, "블로그 백업");
                    getSharedPreferences("creative_studio_prefs", MODE_PRIVATE).edit()
                            .putString("backup_tree_uri", treeUri.toString())
                            .remove("default_zip_backup_uri")
                            .remove("managed_backup_uri")
                            .remove("managed_backup_tree_uri")
                            .apply();
                    evalJs("window.backupFolderChanged&&window.backupFolderChanged()");
                    if (!changeOnly && pendingSaveFile != null && pendingSaveFile.exists()) {
                        new Thread(() -> savePendingZipToBackupFolder(treeUri)).start();
                    }
                } catch (Exception e) {
                    if (!changeOnly) failPendingBackup("백업 폴더 권한을 저장하지 못했습니다.");
                }
            } else if (!changeOnly && pendingSaveFile != null) {
                failPendingBackup("백업 폴더 선택이 취소되었습니다.");
            }
        } else if (requestCode == REQ_ZIP_IMPORT || requestCode == REQ_BLOG_ZIP_IMPORT || requestCode == REQ_STUDIO_BLOG_ZIP_IMPORT) {
            final boolean blog = requestCode != REQ_ZIP_IMPORT;
            final boolean topLevelBlog = requestCode == REQ_STUDIO_BLOG_ZIP_IMPORT;
            restoreStandaloneBlog = topLevelBlog;
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                final Uri uri = data.getData();
                new Thread(() -> prepareZipRestore(uri, blog)).start();
            } else if (topLevelBlog) evalJs("window.studioBlogRestoreCancel&&window.studioBlogRestoreCancel()");
            else if (blog) evalJs("window.blogZipRestoreCancel&&window.blogZipRestoreCancel()");
            else evalJs("window.zipRestoreCancel&&window.zipRestoreCancel()");
        }
    }

    private void evalJs(String script) {
        runOnUiThread(() -> {
            if (webView != null && !isDestroyed()) webView.evaluateJavascript(script, null);
        });
    }

    // v3.0.3: 복원 대상 선택 → 캐시로 복사 → 전체 무결성 검증 후 JS(안전 백업 단계)로 넘긴다.
    // JS 가 복원 전 안전 백업을 만들고 검증까지 마치면 proceedZipRestore() 를 호출한다.
    private void prepareZipRestore(Uri uri, boolean blog) {
        restoreBlogZip = blog;
        if (!blog) restoreStandaloneBlog = false;
        // 이전 복원 상태가 남아 잠긴 것으로 보이면(임시 파일·검증 대기 모두 없음) 정리한다.
        if (zipRestoreBusy && !restoreVerifiedPending && restoreZipFile == null && (restoreZipTemp == null || !restoreZipTemp.exists())) zipRestoreBusy = false;
        if (zipRestoreBusy || backupSaveBusy.get()) {
            final String msg = "다른 백업 또는 복원 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.";
            evalJs("window." + restoreCallback("Fail") + "&&window." + restoreCallback("Fail") + "(" + JSONObject.quote(msg) + ")");
            return;
        }
        zipRestoreBusy = true;
        restoreVerifiedPending = false;
        closeRestoreZip();
        try {
            restoreZipTemp = File.createTempFile("storyhand_restore_", ".zip", getCacheDir());
            if (restoreZipTemp.getUsableSpace() < 16L * 1024 * 1024) throw new Exception("저장 공간이 부족해 복원 파일을 준비할 수 없습니다.");
            try (InputStream in = getContentResolver().openInputStream(uri);
                 OutputStream out = new FileOutputStream(restoreZipTemp)) {
                if (in == null) throw new Exception("파일을 열 수 없습니다.");
                byte[] buffer = new byte[256 * 1024];
                int n;
                while ((n = in.read(buffer)) >= 0) { if (n == 0) continue; out.write(buffer, 0, n); }
            }
            // v3.0.3: 복원 전에 대상 파일 전체를 검증한다. (ZIP 열기·JSON 파싱·형식/범위·필수 구조·첨부 ID 일치·전체 CRC·중복/잘못된 항목)
            final String info = verifyZipFileDeep(restoreZipTemp, Boolean.valueOf(blog));
            restoreVerifiedPending = true;
            final String type = blog ? "blog" : "general";
            final String typeQ = JSONObject.quote(type), infoQ = JSONObject.quote(info);
            final String failName = restoreCallback("Fail");
            runOnUiThread(() -> {
                if (webView == null || isDestroyed()) return;
                String script = "window.csRestoreReady?window.csRestoreReady(" + typeQ + "," + infoQ + "):(window." + failName + "&&window." + failName + "('복원을 준비할 수 없습니다.'),window.abortZipRestoreFallback&&window.abortZipRestoreFallback())";
                webView.evaluateJavascript(script, null);
            });
        } catch (Exception e) {
            restoreVerifiedPending = false;
            zipRestoreBusy = false;
            discardStagedProjectMusicFiles();
            final String msg = "ZIP 백업을 열 수 없습니다: " + (e.getMessage() == null ? "알 수 없는 오류" : e.getMessage());
            evalJs("window." + restoreCallback("Fail") + "&&window." + restoreCallback("Fail") + "(" + JSONObject.quote(msg) + ")");
            closeRestoreZip();
        }
    }

    // JS 가 복원 전 안전 백업까지 마친 뒤 호출한다. (검증된 임시 ZIP 으로 복원 스트리밍 시작)
    private void proceedZipRestoreInternal() {
        if (!restoreVerifiedPending || restoreZipTemp == null || !restoreZipTemp.isFile()) {
            restoreVerifiedPending = false;
            zipRestoreBusy = false;
            final String msg = "복원 파일 검증 상태가 아닙니다. 다시 선택해 주세요.";
            evalJs("window." + restoreCallback("Fail") + "&&window." + restoreCallback("Fail") + "(" + JSONObject.quote(msg) + ")");
            closeRestoreZip();
            return;
        }
        restoreVerifiedPending = false;
        final boolean blog = restoreBlogZip;
        try {
            restoreZipFile = new ZipFile(restoreZipTemp);
            ZipEntry meta = restoreZipFile.getEntry("backup.json");
            if (meta == null) throw new Exception("backup.json이 없습니다.");
            String json;
            try (InputStream in = restoreZipFile.getInputStream(meta);
                 ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[64 * 1024];
                int n;
                while ((n = in.read(buffer)) >= 0) out.write(buffer, 0, n);
                json = out.toString("UTF-8");
            }
            JSONObject parsed = new JSONObject(json);
            boolean blogFormat = "creative-blog-zip-v1".equals(parsed.optString("format"));
            if (blog != blogFormat) throw new Exception(blog ? "블로그 전용 ZIP 백업이 아닙니다." : "블로그 전용 백업은 블로그 관리에서 복원해 주세요.");
            JSONObject mediaScope = blog ? parsed : generalRestoreMediaScope(parsed);
            Set<String> allowedMusicIds = new HashSet<>();
            collectInternalMusicIds(mediaScope, allowedMusicIds);
            stageProjectMusicFromRestoreZip(allowedMusicIds);
            validateBlogMediaBackup(mediaScope);
            restoreZipEntries = new ArrayList<>();
            java.util.Enumeration<? extends ZipEntry> en = restoreZipFile.entries();
            while (en.hasMoreElements()) {
                ZipEntry e = en.nextElement();
                if (!e.isDirectory() && e.getName().startsWith("media/")) restoreZipEntries.add(e);
            }
            restoreZipIndex = 0;
            String jsonB64 = Base64.encodeToString(json.getBytes(StandardCharsets.UTF_8), Base64.NO_WRAP);
            final String call = "window." + restoreCallback("Begin") + "&&window." + restoreCallback("Begin") + "(" + JSONObject.quote(jsonB64) + "," + restoreZipEntries.size() + ")";
            runOnUiThread(() -> webView.evaluateJavascript(call, value -> {
                boolean ok = value != null && value.contains("ok");
                if (!ok) { closeRestoreZip(); discardStagedProjectMusicFiles(); zipRestoreBusy = false; }
                else sendNextRestoreEntry();
            }));
        } catch (Exception e) {
            restoreVerifiedPending = false;
            zipRestoreBusy = false;
            discardStagedProjectMusicFiles();
            final String msg = "ZIP 백업을 열 수 없습니다: " + (e.getMessage() == null ? "알 수 없는 오류" : e.getMessage());
            evalJs("window." + restoreCallback("Fail") + "&&window." + restoreCallback("Fail") + "(" + JSONObject.quote(msg) + ")");
            closeRestoreZip();
        }
    }

    private void sendNextRestoreEntry() {
        if (restoreZipFile == null) return;
        if (restoreZipIndex >= restoreZipEntries.size()) {
            evalJs("window." + restoreCallback("Finish") + "&&window." + restoreCallback("Finish") + "()");
            closeRestoreZip();
            return;
        }
        final ZipEntry entry = restoreZipEntries.get(restoreZipIndex++);
        new Thread(() -> {
            try (InputStream in = restoreZipFile.getInputStream(entry);
                 ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[256 * 1024];
                int n;
                while ((n = in.read(buffer)) >= 0) out.write(buffer, 0, n);
                byte[] bytes = out.toByteArray();
                String comment = entry.getComment();
                String id = null, mime = "application/octet-stream";
                if (comment != null) {
                    int cut = comment.indexOf('\n');
                    if (cut >= 0) { id = comment.substring(0, cut); mime = comment.substring(cut + 1); }
                    else id = comment;
                }
                if (id == null || id.isEmpty()) id = Uri.decode(entry.getName().substring("media/".length()));
                final String finalId = id;
                final String finalMime = (mime == null || mime.isEmpty()) ? "application/octet-stream" : mime;
                runOnUiThread(() -> sendRestoreChunk(bytes, 0, finalId, finalMime));
            } catch (Exception e) {
                final String msg = "백업 파일 복원 중 오류가 발생했습니다: " + (e.getMessage() == null ? "파일 읽기 실패" : e.getMessage());
                evalJs("window." + restoreCallback("Fail") + "&&window." + restoreCallback("Fail") + "(" + JSONObject.quote(msg) + ")");
                closeRestoreZip();
            }
        }).start();
    }

    private void sendRestoreChunk(byte[] bytes, int offset, String id, String mime) {
        final int rawChunk = 192 * 1024; // 3의 배수: 이어 붙인 Base64가 유효합니다.
        if (offset >= bytes.length) {
            String call = "window." + restoreCallback("EntryDone") + "&&window." + restoreCallback("EntryDone") + "(" + JSONObject.quote(id) + "," + JSONObject.quote(mime) + ")";
            webView.evaluateJavascript(call, null);
            return;
        }
        int len = Math.min(rawChunk, bytes.length - offset);
        byte[] part = new byte[len];
        System.arraycopy(bytes, offset, part, 0, len);
        String b64 = Base64.encodeToString(part, Base64.NO_WRAP);
        String call = "window." + restoreCallback("Chunk") + "&&window." + restoreCallback("Chunk") + "(" + JSONObject.quote(id) + "," + JSONObject.quote(b64) + ")";
        webView.evaluateJavascript(call, value -> sendRestoreChunk(bytes, offset + len, id, mime));
    }

    private void closeRestoreZip() {
        try { if (restoreZipFile != null) restoreZipFile.close(); } catch (Exception ignored) { }
        restoreZipFile = null;
        restoreZipEntries = new ArrayList<>();
        restoreZipIndex = 0;
        if (restoreZipTemp != null) {
            try { restoreZipTemp.delete(); } catch (Exception ignored) { }
            restoreZipTemp = null;
        }
    }

    private Uri getBackupTreeUri() {
        String saved = getSharedPreferences("creative_studio_prefs", MODE_PRIVATE)
                .getString("backup_tree_uri", "");
        if (saved == null || saved.isEmpty()) return null;
        try { return Uri.parse(saved); } catch (Exception e) { return null; }
    }

    private String queryDisplayName(Uri uri) {
        if (uri == null) return "";
        try (Cursor c = getContentResolver().query(uri,
                new String[]{DocumentsContract.Document.COLUMN_DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst()) return c.getString(0) == null ? "" : c.getString(0);
        } catch (Exception ignored) { }
        return "";
    }

    private Uri findChildDocument(Uri treeUri, String name) {
        if (treeUri == null || name == null) return null;
        try {
            String treeId = DocumentsContract.getTreeDocumentId(treeUri);
            Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, treeId);
            try (Cursor c = getContentResolver().query(children,
                    new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME},
                    null, null, null)) {
                if (c != null) while (c.moveToNext()) {
                    if (name.equals(c.getString(1))) {
                        return DocumentsContract.buildDocumentUriUsingTree(treeUri, c.getString(0));
                    }
                }
            }
        } catch (Exception ignored) { }
        return null;
    }

    private String findChildDocId(Uri treeUri, String parentDocId, String name) {
        if (treeUri == null || parentDocId == null || name == null) return null;
        try {
            Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, parentDocId);
            try (Cursor c = getContentResolver().query(children,
                    new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME},
                    null, null, null)) {
                if (c != null) while (c.moveToNext()) {
                    if (name.equals(c.getString(1))) return c.getString(0);
                }
            }
        } catch (Exception ignored) { }
        return null;
    }

    private String createChildFolderDocId(Uri treeUri, String parentDocId, String name) {
        try {
            Uri parentUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, parentDocId);
            Uri created = DocumentsContract.createDocument(getContentResolver(), parentUri, DocumentsContract.Document.MIME_TYPE_DIR, name);
            if (created == null) return null;
            return DocumentsContract.getDocumentId(created);
        } catch (Exception e) { return null; }
    }

    // "primary:Documents/창작소" -> "내장 저장공간 / Documents / 창작소"
    private String friendlyFolderPath(String docId) {
        String volume = "", rel = docId == null ? "" : decodeFolderDocId(docId);
        int colon = rel.indexOf(':');
        if (colon >= 0) { volume = rel.substring(0, colon); rel = rel.substring(colon + 1); }
        String base = "primary".equalsIgnoreCase(volume) ? "내장 저장공간" : (volume.isEmpty() ? "저장공간" : "외장 저장공간");
        StringBuilder sb = new StringBuilder(base);
        for (String part : rel.split("/")) if (part != null && !part.trim().isEmpty()) sb.append(" / ").append(part.trim());
        return sb.toString();
    }

    // 일부 OEM 파일 선택기는 tree/document ID를 퍼센트 인코딩한 채로 돌려준다. (예: primary%3ADownload%2F창작소)
    private String decodeFolderDocId(String docId) {
        if (docId == null) return "";
        String out = docId;
        for (int i = 0; i < 2 && out.indexOf('%') >= 0; i++) {
            try { out = Uri.decode(out); } catch (Exception ignored) { break; }
        }
        return out;
    }

    // SAF document ID에서 마지막 폴더명만 안전하게 뽑는다. (트레일링 슬래시·인코딩·NFC/NFD 모두 정리)
    private String lastPathNameOfDocId(String docId) {
        String decoded = decodeFolderDocId(docId).replace('\\', '/').trim();
        while (decoded.endsWith("/")) decoded = decoded.substring(0, decoded.length() - 1);
        int cut = Math.max(decoded.lastIndexOf('/'), decoded.lastIndexOf(':'));
        String tail = cut >= 0 ? decoded.substring(cut + 1) : decoded;
        try { tail = java.text.Normalizer.normalize(tail, java.text.Normalizer.Form.NFC); } catch (Exception ignored) { }
        return tail == null ? "" : tail.trim();
    }

    private boolean isStudioBackupFolderName(String name) {
        if (name == null) return false;
        String n = decodeFolderDocId(name).replace('\\', '/').trim();
        while (n.endsWith("/")) n = n.substring(0, n.length() - 1);
        int cut = Math.max(n.lastIndexOf('/'), n.lastIndexOf(':'));
        String tail = cut >= 0 ? n.substring(cut + 1) : n;
        try { tail = java.text.Normalizer.normalize(tail.trim(), java.text.Normalizer.Form.NFC); } catch (Exception ignored) { }
        return "창작소".equals(tail);
    }

    // 선택한 폴더의 실제 이름을 여러 경로로 확인한다.
    // ① DocumentsContract COLUMN_DISPLAY_NAME (원본/디코딩 document ID 둘 다)
    // ② getDocumentId 마지막 경로 조각(URL 디코딩 포함)  — 기기·파일 선택기마다 ①이 비어 오는 경우가 있어서다.
    private String selectedTreeDisplayName(Uri treeUri) {
        if (treeUri == null) return "";
        String rawTreeDocId = "";
        try { rawTreeDocId = DocumentsContract.getTreeDocumentId(treeUri); } catch (Exception ignored) { }
        String decodedTreeDocId = decodeFolderDocId(rawTreeDocId);
        try {
            String name = queryDisplayName(DocumentsContract.buildDocumentUriUsingTree(treeUri, rawTreeDocId));
            if (name != null && !name.trim().isEmpty()) return name.trim();
            if (!decodedTreeDocId.equals(rawTreeDocId)) {
                name = queryDisplayName(DocumentsContract.buildDocumentUriUsingTree(treeUri, decodedTreeDocId));
                if (name != null && !name.trim().isEmpty()) return name.trim();
            }
        } catch (Exception ignored) { }
        return lastPathNameOfDocId(rawTreeDocId);
    }

    private boolean isSelectedStudioFolder(Uri treeUri) {
        try {
            if (isStudioBackupFolderName(selectedTreeDisplayName(treeUri))) return true;
            return isStudioBackupFolderName(lastPathNameOfDocId(DocumentsContract.getTreeDocumentId(treeUri)));
        } catch (Exception e) { return false; }
    }

    // 사용자가 고른 폴더가 창작소면 그 자체를, 아니면 그 안의 창작소 하위 폴더를 실제 doc ID로 찾아(필요하면 만들어) 백업 루트로 삼는다.
    // 문자열로 ".../창작소"를 덧붙이지 않으므로 창작소/창작소 중복이 생기지 않는다.
    private String ensureBackupRootDocId(Uri treeUri, boolean createIfMissing) throws Exception {
        String treeDocId = DocumentsContract.getTreeDocumentId(treeUri);
        if (isSelectedStudioFolder(treeUri)) return treeDocId;
        String existing = findChildDocId(treeUri, treeDocId, "창작소");
        if (existing != null) return existing;
        if (!createIfMissing) return null;
        String created = createChildFolderDocId(treeUri, treeDocId, "창작소");
        if (created == null) throw new Exception("창작소 폴더를 만들 수 없습니다.");
        return created;
    }

    // 표시용(이름·경로): 실제로 존재하는 루트 폴더 doc ID를 우선 사용한다.
    private String backupRootDocId(Uri treeUri) {
        try {
            String resolved = ensureBackupRootDocId(treeUri, false);
            if (resolved != null) return resolved;
            // 아직 창작소 하위 폴더가 없으면 선택한 폴더 기준으로 표시만 한다. (생성은 폴더 선택/백업 시점에 실제 doc ID로)
            return DocumentsContract.getTreeDocumentId(treeUri);
        } catch (Exception e) { return null; }
    }

    private String ensureBackupSubfolderDocId(Uri treeUri, String subfolder) throws Exception {
        String rootId = ensureBackupRootDocId(treeUri, true);
        migrateLegacyNestedStudioFolders(treeUri, rootId);
        String existing = findChildDocId(treeUri, rootId, subfolder);
        if (existing != null) return existing;
        String created = createChildFolderDocId(treeUri, rootId, subfolder);
        if (created == null) throw new Exception(subfolder + " 폴더를 만들 수 없습니다.");
        return created;
    }

    // v2.9.0 버그로 root/창작소/전체 백업 · root/창작소/블로그 백업 안에 저장된 앱 백업 ZIP을
    // 올바른 root/전체 백업 · root/블로그 백업으로 옮기고, 비어 버린 중첩 창작소 폴더를 정리한다.
    private void migrateLegacyNestedStudioFolders(Uri treeUri, String rootDocId) {
        if (nestedStudioBackupMigrationDone || treeUri == null || rootDocId == null) return;
        nestedStudioBackupMigrationDone = true;
        try {
            String nestedRoot = findChildDocId(treeUri, rootDocId, "창작소");
            if (nestedRoot == null || nestedRoot.equals(rootDocId)) return;
            for (String sub : new String[]{"전체 백업", "블로그 백업"}) {
                String nestedSub = findChildDocId(treeUri, nestedRoot, sub);
                if (nestedSub == null) continue;
                List<String> srcIds = new ArrayList<>();
                List<String> srcNames = new ArrayList<>();
                try {
                    Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, nestedSub);
                    try (Cursor c = getContentResolver().query(children,
                            new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME},
                            null, null, null)) {
                        if (c != null) while (c.moveToNext()) {
                            String id = c.getString(0), n = c.getString(1);
                            if (id == null || n == null) continue;
                            String lower = n.toLowerCase(java.util.Locale.ROOT);
                            if (lower.endsWith(".zip") && (n.startsWith("전체백업") || n.startsWith("블로그백업"))) {
                                srcIds.add(id); srcNames.add(n);
                            }
                        }
                    }
                } catch (Exception ignored) { continue; }
                if (srcIds.isEmpty()) continue;
                String properSub = findChildDocId(treeUri, rootDocId, sub);
                if (properSub == null) properSub = createChildFolderDocId(treeUri, rootDocId, sub);
                if (properSub == null) continue;
                Uri properParent = DocumentsContract.buildDocumentUriUsingTree(treeUri, properSub);
                Uri nestedParent = DocumentsContract.buildDocumentUriUsingTree(treeUri, nestedSub);
                for (int i = 0; i < srcIds.size(); i++) {
                    String name = srcNames.get(i);
                    String targetName = findChildDocId(treeUri, properSub, name) == null ? name : uniqueBackupName(treeUri, properSub, name);
                    Uri src = DocumentsContract.buildDocumentUriUsingTree(treeUri, srcIds.get(i));
                    boolean moved = false;
                    try {
                        Uri movedUri = DocumentsContract.moveDocument(getContentResolver(), src, nestedParent, properParent);
                        if (movedUri != null) {
                            if (!name.equals(targetName)) { try { DocumentsContract.renameDocument(getContentResolver(), movedUri, targetName); } catch (Exception ignored) { } }
                            moved = true;
                        }
                    } catch (Exception ignored) { }
                    if (!moved) {
                        try (InputStream in = getContentResolver().openInputStream(src)) {
                            if (in != null) {
                                Uri dst = DocumentsContract.createDocument(getContentResolver(), properParent, "application/zip", targetName);
                                if (dst != null) {
                                    boolean copied = false;
                                    try (OutputStream out = getContentResolver().openOutputStream(dst, "wt")) {
                                        if (out != null) {
                                            byte[] buf = new byte[256 * 1024]; int n;
                                            while ((n = in.read(buf)) >= 0) out.write(buf, 0, n);
                                            out.flush(); copied = true;
                                        }
                                    }
                                    if (copied) { try { DocumentsContract.deleteDocument(getContentResolver(), src); } catch (Exception ignored) { } }
                                    else { try { DocumentsContract.deleteDocument(getContentResolver(), dst); } catch (Exception ignored) { } }
                                }
                            }
                        } catch (Exception ignored) { }
                    }
                }
                deleteFolderIfEmpty(treeUri, nestedSub);
            }
            deleteFolderIfEmpty(treeUri, nestedRoot);
        } catch (Exception ignored) { }
    }

    private void deleteFolderIfEmpty(Uri treeUri, String dirDocId) {
        try {
            Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, dirDocId);
            try (Cursor c = getContentResolver().query(children,
                    new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID}, null, null, null)) {
                if (c != null && c.moveToFirst()) return;
            }
            DocumentsContract.deleteDocument(getContentResolver(), DocumentsContract.buildDocumentUriUsingTree(treeUri, dirDocId));
        } catch (Exception ignored) { }
    }

    private String uniqueBackupName(Uri treeUri, String dirId, String requested) {
        String base = requested.replaceAll("(?i)\\.zip$", "");
        if (findChildDocId(treeUri, dirId, requested) == null) return requested;
        // v2.9.2: 이름 충돌 시 붙이는 이름도 이전 자동 백업 패턴(_YYYYMMDD_HHMMSS)과 맞춰 다음 백업 때 자동 정리되게 한다.
        String stamp = new java.text.SimpleDateFormat("yyyyMMdd_HHmmss", java.util.Locale.ROOT).format(new java.util.Date());
        String candidate = base + "_" + stamp + ".zip";
        if (findChildDocId(treeUri, dirId, candidate) == null) return candidate;
        for (int i = 2; i < 1000; i++) {
            candidate = base + "_" + stamp + "_" + i + ".zip";
            if (findChildDocId(treeUri, dirId, candidate) == null) return candidate;
        }
        return base + "_" + System.currentTimeMillis() + ".zip";
    }

    private boolean copyFileToUri(File src, Uri dst) {
        try (InputStream in = new FileInputStream(src);
             OutputStream out = getContentResolver().openOutputStream(dst, "wt")) {
            if (out == null) return false;
            byte[] buffer = new byte[256 * 1024];
            int n;
            while ((n = in.read(buffer)) >= 0) out.write(buffer, 0, n);
            out.flush();
            return true;
        } catch (Exception e) { return false; }
    }

    // ===== v3.0.3: ZIP 백업 전체 무결성 검증 (스트리밍 CRC · 구조 · 매니페스트 · 경로/중복 항목 확인) =====
    private static final long MAX_ZIP_ENTRY_BYTES = 1024L * 1024L * 1024L;      // 항목 1개 최대 1GB
    private static final long MAX_BACKUP_JSON_BYTES = 256L * 1024L * 1024L;     // backup.json 최대 256MB
    private static final int MAX_ZIP_ENTRIES = 200000;

    static boolean isSafeZipEntryName(String name) {
        if (name == null || name.isEmpty() || name.length() > 512) return false;
        if (name.startsWith("/") || name.startsWith("\\") || name.indexOf('\\') >= 0) return false;
        if (name.indexOf(':') >= 0) return false;
        for (int i = 0; i < name.length(); i++) { char c = name.charAt(i); if (c < 0x20 || c == 0x7f) return false; }
        for (String seg : name.split("/")) { if (seg.isEmpty() || seg.equals(".") || seg.equals("..")) return false; }
        return true;
    }

    static boolean isAllowedZipEntryName(String name) {
        if ("backup.json".equals(name)) return true;
        if (name.startsWith("media/") && name.length() > "media/".length()) return true;
        if (name.startsWith("internal_music/") && name.length() > "internal_music/".length()) return true;
        return false;
    }

    static boolean isValidAttachmentId(String id) {
        if (id == null) return false;
        String s = id.trim();
        if (s.isEmpty() || s.length() > 300) return false;
        if (s.equals("undefined") || s.equals("null")) return false;
        for (int i = 0; i < s.length(); i++) { char c = s.charAt(i); if (c < 0x20 || c == 0x7f || c == '/' || c == '\\') return false; }
        String low = s.toLowerCase(java.util.Locale.ROOT);
        if (low.startsWith("data:") || low.startsWith("http:") || low.startsWith("https:")) return false;
        return true;
    }

    private static String mediaEntryId(ZipEntry e) {
        String n = e.getName();
        String comment = e.getComment();
        String id = null;
        if (comment != null && !comment.isEmpty()) {
            int cut = comment.indexOf('\n');
            id = cut >= 0 ? comment.substring(0, cut) : comment;
        }
        if (id == null || id.trim().isEmpty()) {
            try { id = Uri.decode(n.substring("media/".length())); } catch (Exception ignored) { id = n.substring("media/".length()); }
        }
        return id == null ? "" : id.trim();
    }

    // ZIP 항목 하나를 스트리밍으로 끝까지 읽어 CRC·크기를 검사한다. (대용량 항목도 메모리에 한꺼번에 올리지 않음)
    private static long streamVerifyZipEntry(ZipFile zf, ZipEntry e, MessageDigest md, long maxBytes) throws Exception {
        CRC32 crc = new CRC32();
        long total = 0;
        byte[] buf = new byte[256 * 1024];
        try (InputStream in = zf.getInputStream(e)) {
            int n;
            while ((n = in.read(buf)) >= 0) {
                if (n == 0) continue;
                crc.update(buf, 0, n);
                if (md != null) md.update(buf, 0, n);
                total += n;
                if (maxBytes > 0 && total > maxBytes) throw new Exception("ZIP 항목이 너무 큽니다: " + e.getName());
            }
        }
        if (e.getCrc() >= 0 && e.getCrc() != crc.getValue()) throw new Exception("ZIP 항목 CRC가 일치하지 않습니다: " + e.getName());
        if (e.getSize() >= 0 && e.getSize() != total) throw new Exception("ZIP 항목 크기가 일치하지 않습니다: " + e.getName());
        return total;
    }

    private static String hexOf(byte[] bytes) {
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) sb.append(String.format(java.util.Locale.ROOT, "%02x", b & 0xff));
        return sb.toString();
    }

    /**
     * ZIP 백업 파일 전체를 검증한다. (임시 캐시 파일·앱 캐시에 복사한 파일용 — 중앙 디렉터리까지 검사)
     * expectedBlog: TRUE=블로그 백업, FALSE=전체 백업, null=내용(backup.json 형식)으로 자동 판별
     * 통과하면 결과 JSON 문자열({ok:true, blog, legacy, ...}), 실패하면 예외를 던진다.
     */
    private String verifyZipFileDeep(File file, Boolean expectedBlog) throws Exception {
        if (file == null || !file.isFile()) throw new Exception("백업 파일을 찾을 수 없습니다.");
        ZipFile zf = null;
        try {
            try { zf = new ZipFile(file); }
            catch (Exception ze) { throw new Exception("ZIP 파일이 손상되었거나 ZIP 형식이 아닙니다."); }
            java.util.Enumeration<? extends ZipEntry> en = zf.entries();
            Set<String> names = new HashSet<String>();
            Set<String> mediaIds = new HashSet<String>();
            Set<String> nativeIds = new HashSet<String>();
            String json = null;
            int count = 0;
            while (en.hasMoreElements()) {
                ZipEntry e = en.nextElement();
                count++;
                if (count > MAX_ZIP_ENTRIES) throw new Exception("ZIP 항목 수가 너무 많습니다.");
                String n = e.getName();
                if (!isSafeZipEntryName(n)) throw new Exception("잘못된 ZIP 항목이 포함되어 있습니다: " + n);
                if (!names.add(n)) throw new Exception("중복된 ZIP 항목이 있습니다: " + n);
                if (e.isDirectory()) throw new Exception("허용되지 않은 ZIP 항목이 있습니다: " + n);
                if (!isAllowedZipEntryName(n)) throw new Exception("허용되지 않은 ZIP 항목이 있습니다: " + n);
                int method = e.getMethod();
                if (method != ZipEntry.STORED && method != ZipEntry.DEFLATED) throw new Exception("지원하지 않는 ZIP 압축 방식입니다: " + n);
                if ("backup.json".equals(n)) {
                    if (e.getSize() > MAX_BACKUP_JSON_BYTES) throw new Exception("backup.json이 너무 큽니다.");
                    streamVerifyZipEntry(zf, e, null, MAX_BACKUP_JSON_BYTES);
                    ByteArrayOutputStream out = new ByteArrayOutputStream();
                    try (InputStream in = zf.getInputStream(e)) {
                        byte[] buf = new byte[256 * 1024]; int r;
                        while ((r = in.read(buf)) >= 0) { if (r == 0) continue; out.write(buf, 0, r); }
                    }
                    json = out.toString("UTF-8");
                    if (json.length() == 0) throw new Exception("backup.json이 비어 있습니다.");
                } else if (n.startsWith("media/")) {
                    String id = mediaEntryId(e);
                    if (id.isEmpty() || !isValidAttachmentId(id)) throw new Exception("첨부 항목 ID가 올바르지 않습니다: " + n);
                    if (!mediaIds.add(id)) throw new Exception("중복된 첨부 항목이 있습니다: " + id);
                    streamVerifyZipEntry(zf, e, null, MAX_ZIP_ENTRY_BYTES);
                } else { // internal_music/<sha256>.bin
                    String fn = n.substring("internal_music/".length());
                    if (!fn.matches("^[0-9a-fA-F]{64}\\.bin$")) throw new Exception("음악·영상 항목 이름이 올바르지 않습니다: " + n);
                    String id = fn.substring(0, 64).toLowerCase(java.util.Locale.ROOT);
                    if (!nativeIds.add(id)) throw new Exception("중복된 음악·영상 항목이 있습니다: " + n);
                    MessageDigest digest = MessageDigest.getInstance("SHA-256");
                    streamVerifyZipEntry(zf, e, digest, MAX_ZIP_ENTRY_BYTES);
                    if (!id.equals(hexOf(digest.digest()))) throw new Exception("음악·영상 백업 파일이 손상되었습니다: " + n);
                }
            }
            if (json == null) throw new Exception("backup.json이 없습니다.");
            JSONObject parsed;
            try { parsed = new JSONObject(json); } catch (Exception je) { throw new Exception("backup.json 내용이 올바른 JSON이 아닙니다."); }
            String format = parsed.optString("format", "");
            boolean blogFormat = "creative-blog-zip-v1".equals(format);
            boolean blog;
            if (expectedBlog == null) blog = blogFormat;
            else {
                blog = expectedBlog.booleanValue();
                if (blog && !blogFormat) throw new Exception("블로그 전용 ZIP 백업이 아닙니다.");
                if (!blog && blogFormat) throw new Exception("블로그 전용 백업은 블로그 관리에서 복원해 주세요.");
            }
            JSONObject manifest = parsed.optJSONObject("_backupManifest");
            boolean legacy = manifest == null;
            JSONObject scopeJson;
            if (blog) {
                JSONObject blogObj = parsed.optJSONObject("blog");
                boolean studioBlog = parsed.optJSONArray("standaloneBlogs") != null;
                boolean legacyBlog = blogObj != null && blogObj.optJSONArray("posts") != null;
                if (!studioBlog && !legacyBlog) throw new Exception("블로그 백업 데이터 구조가 올바르지 않습니다.");
                if ("general-excludes-blog-v1".equals(parsed.optString("_backupScope", ""))) throw new Exception("블로그 백업 파일이 아닙니다.");
                scopeJson = parsed;
            } else {
                if ("blog-only-v1".equals(parsed.optString("_backupScope", ""))) throw new Exception("전체 백업 파일이 아닙니다.");
                if (parsed.optJSONArray("projects") == null || parsed.optJSONArray("settings") == null || parsed.optJSONArray("characters") == null)
                    throw new Exception("전체 백업 데이터 구조가 올바르지 않습니다.");
                scopeJson = generalRestoreMediaScope(parsed);
            }
            if (manifest != null) {
                String mScope = manifest.optString("scope", "");
                if (blog && !"blog".equals(mScope)) throw new Exception("블로그 백업 검증 정보가 올바르지 않습니다.");
                if (!blog && !"general".equals(mScope)) throw new Exception("전체 백업 검증 정보가 올바르지 않습니다.");
                if (manifest.optInt("version", 0) < 1) throw new Exception("백업 검증 정보 버전이 올바르지 않습니다.");
                JSONArray att = manifest.optJSONArray("attachments");
                if (att == null) throw new Exception("백업 첨부 파일 목록이 없습니다.");
                Set<String> expectedIds = new HashSet<String>();
                for (int i = 0; i < att.length(); i++) {
                    JSONObject a = att.optJSONObject(i);
                    String id = a == null ? "" : a.optString("id", "");
                    if (id.isEmpty() || !isValidAttachmentId(id)) throw new Exception("백업 첨부 파일 목록이 올바르지 않습니다.");
                    if (!expectedIds.add(id)) throw new Exception("백업 첨부 파일 목록에 중복이 있습니다: " + id);
                }
                if (manifest.has("attachmentCount") && manifest.optInt("attachmentCount", -1) != expectedIds.size())
                    throw new Exception("백업 첨부 파일 개수가 검증 정보와 다릅니다.");
                Set<String> missing = new HashSet<String>(expectedIds); missing.removeAll(mediaIds);
                Set<String> extra = new HashSet<String>(mediaIds); extra.removeAll(expectedIds);
                if (!missing.isEmpty() || !extra.isEmpty())
                    throw new Exception("백업 첨부 파일이 ZIP 내용과 일치하지 않습니다 (누락 " + missing.size() + "개, 추가 " + extra.size() + "개).");
                Set<String> expectedNative = new HashSet<String>();
                collectInternalMusicIds(scopeJson, expectedNative);
                Set<String> nm = new HashSet<String>(expectedNative); nm.removeAll(nativeIds);
                Set<String> ne = new HashSet<String>(nativeIds); ne.removeAll(expectedNative);
                if (!nm.isEmpty() || !ne.isEmpty())
                    throw new Exception("백업의 음악·영상 파일이 ZIP 내용과 일치하지 않습니다 (누락 " + nm.size() + "개, 추가 " + ne.size() + "개).");
            }
            JSONObject result = new JSONObject();
            result.put("ok", true);
            result.put("blog", blog);
            result.put("legacy", legacy);
            result.put("format", format);
            result.put("entries", count);
            result.put("attachments", mediaIds.size());
            result.put("nativeMedia", nativeIds.size());
            return result.toString();
        } finally {
            try { if (zf != null) zf.close(); } catch (Exception ignored) { }
        }
    }

    // SAF 문서(Uri)를 앱 캐시로 복사해 전체 검증한다. (외부 저장소에 실제로 기록된 ZIP 확인용)
    private String copyUriToCacheAndVerify(Uri uri, Boolean expectedBlog) throws Exception {
        if (uri == null) throw new Exception("백업 파일을 열 수 없습니다.");
        File tmp = File.createTempFile("storyhand_verify_", ".zip", getCacheDir());
        try {
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                if (in == null) throw new Exception("백업 파일을 열 수 없습니다.");
                try (OutputStream out = new FileOutputStream(tmp)) {
                    byte[] buf = new byte[256 * 1024]; int n;
                    while ((n = in.read(buf)) >= 0) { if (n == 0) continue; out.write(buf, 0, n); }
                }
            }
            return verifyZipFileDeep(tmp, expectedBlog);
        } finally { try { tmp.delete(); } catch (Exception ignored) { } }
    }

    private boolean verifyBackupDocumentExpected(Uri docUri, boolean expectBlog) {
        try { copyUriToCacheAndVerify(docUri, Boolean.valueOf(expectBlog)); return true; } catch (Exception ignored) { return false; }
    }

    // v3.0.3: backup.json 존재 여부만 보던 검증을 전체 무결성 검증(열기·JSON·형식/범위·필수 구조·첨부 일치·전체 CRC·중복/잘못된 항목)으로 교체.
    // 임시 ZIP·외부 저장소에 실제로 기록된 ZIP 모두 이 검증을 통과해야 한다.
    private boolean verifyBackupUri(Uri uri) {
        try {
            String name = queryDisplayName(uri);
            Boolean expect = expectedBlogFromBackupName(name);
            copyUriToCacheAndVerify(uri, expect);
            return true;
        } catch (Exception ignored) { return false; }
    }

    private static Boolean expectedBlogFromBackupName(String name) {
        if (name == null) return null;
        String n = name;
        try { n = java.text.Normalizer.normalize(name, java.text.Normalizer.Form.NFC); } catch (Exception ignored) { }
        if (n.startsWith("블로그백업")) return Boolean.TRUE;
        if (n.startsWith("전체백업")) return Boolean.FALSE;
        if (n.startsWith("복원전_안전백업_블로그")) return Boolean.TRUE;
        if (n.startsWith("복원전_안전백업_전체")) return Boolean.FALSE;
        return null;
    }

    // ===== v2.9.2: 관리 백업은 고정 파일명 1개만 유지한다. (전체백업.zip / 블로그백업.zip) =====
    private static final String MANAGED_GENERAL_BACKUP_NAME = "전체백업.zip";
    private static final String MANAGED_BLOG_BACKUP_NAME = "블로그백업.zip";
    // 이전 버전(v2.9.0/v2.9.1)이 매번 새 이름으로 남긴 앱 자동 백업 파일만 자동 정리 대상이다.
    // 예) 전체백업_20261225.zip · 전체백업_20261225_101010.zip · 전체백업_20261225_101010_2.zip (블로그백업_… 동일)
    static final String LEGACY_AUTO_BACKUP_REGEX_TEMPLATE = "^(?:전체백업|블로그백업)_\\d{8}(?:_\\d{6})?(?:_\\d+)?\\.zip$";
    // 저장 중 임시 파일(.전체백업_pending_<ts>.zip.tmp · .전체백업_prev_<ts>.zip.tmp) — 목록에 노출하지 않고 잔여물만 정리한다.
    static final String BACKUP_TEMP_FILE_REGEX = "^\\.[^/]+_(?:pending|prev)_\\d+\\.zip\\.tmp$";
    // v3.0.3: 복원 전 안전 백업 — 고정 백업(전체백업.zip/블로그백업.zip)과 별도 파일명으로 같은 폴더에 보관한다.
    static final String SAFETY_BACKUP_PREFIX = "복원전_안전백업_";
    static final String SAFETY_BACKUP_REGEX = "^복원전_안전백업_(전체|블로그)_\\d{8}_\\d{6}(?:_\\d+)?\\.zip$";
    // 임시 파일 이름에서 원래 파일 이름(base)을 뽑아낸다: ".<base>_pending_<ts>.zip.tmp" → "<base>"
    static final String BACKUP_TEMP_PARSE_REGEX = "^\\.(.+)_(pending|prev)_(\\d+)\\.zip\\.tmp$";

    static boolean isSafetyBackupName(String name) {
        if (name == null) return false;
        String n = name;
        try { n = java.text.Normalizer.normalize(name, java.text.Normalizer.Form.NFC); } catch (Exception ignored) { }
        return n.matches(SAFETY_BACKUP_REGEX);
    }

    static String tempBackupBaseName(String name) {
        if (name == null) return null;
        String n = name;
        try { n = java.text.Normalizer.normalize(name, java.text.Normalizer.Form.NFC); } catch (Exception ignored) { }
        java.util.regex.Matcher m = java.util.regex.Pattern.compile(BACKUP_TEMP_PARSE_REGEX).matcher(n);
        return m.matches() ? m.group(1) : null;
    }

    static boolean isLegacyAutoBackupName(String name, String baseName) {
        if (name == null || baseName == null) return false;
        String n = name;
        try { n = java.text.Normalizer.normalize(name, java.text.Normalizer.Form.NFC); } catch (Exception ignored) { }
        return n.matches("^" + java.util.regex.Pattern.quote(baseName) + "_\\d{8}(?:_\\d{6})?(?:_\\d+)?\\.zip$");
    }

    static boolean isBackupTempFileName(String name) {
        if (name == null) return false;
        String n = name;
        try { n = java.text.Normalizer.normalize(name, java.text.Normalizer.Form.NFC); } catch (Exception ignored) { }
        return n.matches(BACKUP_TEMP_FILE_REGEX);
    }

    // 이름 변경이 안 되는 저장소를 위한 복사 fallback: 새 문서 생성 → 복사 → backup.json 검증. 실패하면 만든 문서를 지우고 null.
    private Uri copyBackupDocument(Uri src, Uri dirUri, String targetName) {
        Uri dst = null;
        try {
            dst = DocumentsContract.createDocument(getContentResolver(), dirUri, "application/zip", targetName);
            if (dst == null) return null;
            try (InputStream in = getContentResolver().openInputStream(src);
                 OutputStream out = getContentResolver().openOutputStream(dst, "wt")) {
                if (in == null || out == null) throw new Exception("백업 파일을 열 수 없습니다.");
                byte[] buf = new byte[256 * 1024];
                int n;
                while ((n = in.read(buf)) >= 0) out.write(buf, 0, n);
                out.flush();
            }
            if (!verifyBackupUri(dst)) throw new Exception("복사한 백업 파일 검증 실패");
            return dst;
        } catch (Exception e) {
            if (dst != null) { try { DocumentsContract.deleteDocument(getContentResolver(), dst); } catch (Exception ignored) { } }
            return null;
        }
    }

    // 교체가 완료된 뒤 같은 폴더의 이전 자동 백업 파일(전체백업_YYYYMMDD*.zip 등)만 지운다.
    // 사용자가 직접 이름 지은 다른 .zip 파일과 현재 고정 파일(전체백업.zip / 블로그백업.zip)은 대상이 아니다.
    private void cleanupOldAutoBackups(Uri treeUri, String dirId, String baseName) {
        try {
            Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, dirId);
            List<String> ids = new ArrayList<>();
            try (Cursor c = getContentResolver().query(children,
                    new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME},
                    null, null, null)) {
                if (c != null) while (c.moveToNext()) {
                    String id = c.getString(0), name = c.getString(1);
                    if (id != null && isLegacyAutoBackupName(name, baseName)) ids.add(id);
                }
            }
            for (String id : ids) {
                try { DocumentsContract.deleteDocument(getContentResolver(), DocumentsContract.buildDocumentUriUsingTree(treeUri, id)); } catch (Exception ignored) { }
            }
        } catch (Exception ignored) { }
    }

    // 이전 실행이 중단되어 남은 숨김 임시 파일(.pending/.prev *.zip.tmp)을 정리한다.
    // v3.0.3: 이 폴더의 고정 백업(전체백업/블로그백업) 교체 중에 생긴 임시 파일만 정리한다.
    // 복원 전 안전 백업의 임시 파일과 사용자가 따로 저장한 ZIP은 건드리지 않는다.
    private void cleanupBackupTempFiles(Uri treeUri, String dirId) {
        try {
            Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, dirId);
            List<String> ids = new ArrayList<>();
            try (Cursor c = getContentResolver().query(children,
                    new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME},
                    null, null, null)) {
                if (c != null) while (c.moveToNext()) {
                    String id = c.getString(0), name = c.getString(1);
                    if (id == null || !isBackupTempFileName(name)) continue;
                    String base = tempBackupBaseName(name);
                    if (base != null && (base.equals("전체백업") || base.equals("블로그백업"))) ids.add(id);
                }
            }
            for (String id : ids) {
                try { DocumentsContract.deleteDocument(getContentResolver(), DocumentsContract.buildDocumentUriUsingTree(treeUri, id)); } catch (Exception ignored) { }
            }
        } catch (Exception ignored) { }
    }

    private static String friendlyBackupError(Exception e) {
        String m = e == null ? null : e.getMessage();
        if (m == null || m.trim().isEmpty()) return "ZIP 백업 저장 실패: 알 수 없는 오류";
        String low = m.toLowerCase(java.util.Locale.ROOT);
        if (low.contains("enospc") || low.contains("no space") || low.contains("space left") || low.contains("disk full") || m.contains("저장 공간이 부족"))
            return "저장 공간이 부족해 백업 파일을 저장하지 못했습니다. 기존 정상 백업은 그대로 유지했습니다.";
        if (e instanceof SecurityException || low.contains("eacces") || low.contains("permission") || m.contains("권한"))
            return "백업 저장 폴더에 접근 권한이 없어 저장하지 못했습니다. 저장 폴더를 다시 선택해 주세요. 기존 정상 백업은 그대로 유지했습니다.";
        return "ZIP 백업 저장 실패: " + m + " (기존 정상 백업은 그대로 유지했습니다)";
    }

    private void cleanupPendingBackupFile() {
        if (pendingSaveFile != null) {
            try { pendingSaveFile.delete(); } catch (Exception ignored) { }
            pendingSaveFile = null;
        }
    }

    private void failPendingBackup(String message) {
        cleanupPendingBackupFile();
        evalJs("window.zipBackupNativeFail&&window.zipBackupNativeFail(" + JSONObject.quote(message) + ")");
    }

    // ===== v3.0.3: 강제 종료·비정상 종료로 남은 .pending/.prev 임시 백업 확인·복구 =====
    private static class BackupChild { String id; String name; long modified; }

    private List<BackupChild> listBackupDirChildren(Uri treeUri, String dirId) throws Exception {
        List<BackupChild> out = new ArrayList<BackupChild>();
        Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, dirId);
        try (Cursor c = getContentResolver().query(children,
                new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME, DocumentsContract.Document.COLUMN_LAST_MODIFIED},
                null, null, null)) {
            if (c != null) while (c.moveToNext()) {
                BackupChild b = new BackupChild();
                b.id = c.getString(0); b.name = c.getString(1);
                b.modified = c.getColumnCount() > 2 && !c.isNull(2) ? c.getLong(2) : 0;
                if (b.id != null && b.name != null) out.add(b);
            }
        }
        return out;
    }

    private static void putQuiet(JSONObject o, String k, Object v) {
        try { o.put(k, v); } catch (Exception ignored) { }
    }
    private static void addQuiet(JSONArray a, Object v) {
        try { a.put(v); } catch (Exception ignored) { }
    }

    // 임시 파일이 남아 있지 않으면 아무 것도 하지 않는다. (정상일 때 목록 조회가 느려지지 않도록)
    private void recoverFolderInterrupted(Uri treeUri, String dirId, String subfolder, String mainBase, boolean mainExpectBlog, JSONArray recovered, JSONArray problems) {
        try {
            List<BackupChild> children = listBackupDirChildren(treeUri, dirId);
            java.util.Map<String, List<BackupChild>> tempByBase = new java.util.LinkedHashMap<String, List<BackupChild>>();
            java.util.Map<String, BackupChild> fixedByName = new java.util.HashMap<String, BackupChild>();
            for (BackupChild b : children) {
                String base = tempBackupBaseName(b.name);
                if (base != null) {
                    List<BackupChild> list = tempByBase.get(base);
                    if (list == null) { list = new ArrayList<BackupChild>(); tempByBase.put(base, list); }
                    list.add(b);
                } else if (b.name.endsWith(".zip")) {
                    fixedByName.put(b.name, b);
                }
            }
            if (tempByBase.isEmpty()) return;
            for (java.util.Map.Entry<String, List<BackupChild>> entry : tempByBase.entrySet()) {
                String base = entry.getKey();
                boolean isMain = mainBase.equals(base);
                String fixedName = base + ".zip";
                if (!isMain && !isSafetyBackupName(fixedName)) continue; // 앱이 만든 임시 파일이 아니면 건드리지 않는다 (수동 ZIP 보호)
                boolean expectBlog = isMain ? mainExpectBlog : subfolder.equals("블로그 백업");
                recoverBaseInterrupted(treeUri, dirId, subfolder, base, fixedByName.get(fixedName), entry.getValue(), expectBlog, isMain, recovered, problems);
            }
        } catch (Exception e) {
            addQuiet(problems, subfolder + ": 백업 폴더 확인 중 오류 — " + (e.getMessage() == null ? "알 수 없는 오류" : e.getMessage()));
        }
    }

    private void recoverBaseInterrupted(Uri treeUri, String dirId, String subfolder, String base, BackupChild fixed, List<BackupChild> temps, boolean expectBlog, boolean reportProblems, JSONArray recovered, JSONArray problems) {
        try {
            if (temps == null || temps.isEmpty()) return;
            String fixedName = base + ".zip";
            boolean fixedOk = false;
            if (fixed != null) fixedOk = verifyBackupDocumentExpected(DocumentsContract.buildDocumentUriUsingTree(treeUri, fixed.id), expectBlog);
            if (fixedOk) {
                // 정상 고정 백업이 검증된 뒤에야 남은 임시 파일을 정리한다.
                for (BackupChild t : temps) { try { DocumentsContract.deleteDocument(getContentResolver(), DocumentsContract.buildDocumentUriUsingTree(treeUri, t.id)); } catch (Exception ignored) { } }
                return;
            }
            // 고정 파일이 없거나 손상됨 → 검증된 이전 백업(.prev 우선, 다음 .pending)을 복구한다.
            List<BackupChild> prevs = new ArrayList<BackupChild>();
            List<BackupChild> pendings = new ArrayList<BackupChild>();
            for (BackupChild t : temps) {
                String n = t.name;
                try { n = java.text.Normalizer.normalize(t.name, java.text.Normalizer.Form.NFC); } catch (Exception ignored) { }
                if (n.contains("_prev_")) prevs.add(t); else pendings.add(t);
            }
            java.util.Comparator<BackupChild> byNewest = (a, b) -> Long.compare(b.modified, a.modified);
            java.util.Collections.sort(prevs, byNewest);
            java.util.Collections.sort(pendings, byNewest);
            List<BackupChild> candidates = new ArrayList<BackupChild>();
            candidates.addAll(prevs); candidates.addAll(pendings);
            BackupChild chosen = null;
            for (BackupChild t : candidates) {
                if (verifyBackupDocumentExpected(DocumentsContract.buildDocumentUriUsingTree(treeUri, t.id), expectBlog)) { chosen = t; break; }
            }
            if (chosen == null) {
                if (reportProblems) addQuiet(problems, subfolder + ": " + fixedName + " 백업이 없거나 손상되었지만 검증을 통과하는 이전 임시 백업이 없어 복구하지 못했습니다. 임시 파일은 삭제하지 않고 보관했습니다.");
                return;
            }
            Uri fixedUri = fixed == null ? null : DocumentsContract.buildDocumentUriUsingTree(treeUri, fixed.id);
            Uri chosenUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, chosen.id);
            Uri dirUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, dirId);
            if (fixedUri != null) { try { DocumentsContract.deleteDocument(getContentResolver(), fixedUri); } catch (Exception ignored) { } }
            Uri restored = null;
            try { restored = DocumentsContract.renameDocument(getContentResolver(), chosenUri, fixedName); } catch (Exception ignored) { }
            if (restored == null) {
                restored = copyBackupDocument(chosenUri, dirUri, fixedName);
                if (restored != null) { try { DocumentsContract.deleteDocument(getContentResolver(), chosenUri); } catch (Exception ignored) { } }
            }
            if (restored == null || !verifyBackupDocumentExpected(restored, expectBlog)) {
                if (reportProblems) addQuiet(problems, subfolder + ": 검증된 이전 백업을 " + fixedName + "으로 복구하지 못했습니다. 임시 파일은 그대로 보관했습니다.");
                return;
            }
            JSONObject row = new JSONObject();
            putQuiet(row, "folder", subfolder); putQuiet(row, "from", chosen.name); putQuiet(row, "to", fixedName);
            if (recovered != null) addQuiet(recovered, row);
            // 복구된 고정 백업이 검증된 뒤에만 남은 임시 파일을 정리한다.
            for (BackupChild t : temps) {
                if (t == chosen) continue;
                try { DocumentsContract.deleteDocument(getContentResolver(), DocumentsContract.buildDocumentUriUsingTree(treeUri, t.id)); } catch (Exception ignored) { }
            }
        } catch (Exception e) {
            if (reportProblems) addQuiet(problems, subfolder + ": 백업 복구 중 오류 — " + (e.getMessage() == null ? "알 수 없는 오류" : e.getMessage()));
        }
    }

    private synchronized String recoverInterruptedBackupsInternal() {
        JSONArray recovered = new JSONArray();
        JSONArray problems = new JSONArray();
        JSONObject out = new JSONObject();
        try {
            Uri tree = getBackupTreeUri();
            if (tree == null) { putQuiet(out, "recovered", recovered); putQuiet(out, "problems", problems); return out.toString(); }
            if (backupSaveBusy.get() || zipRestoreBusy) { putQuiet(out, "recovered", recovered); putQuiet(out, "problems", problems); putQuiet(out, "skipped", true); return out.toString(); }
            String[] subs = new String[]{"전체 백업", "블로그 백업"};
            String[] bases = new String[]{"전체백업", "블로그백업"};
            for (int i = 0; i < subs.length; i++) {
                try {
                    String dirId = ensureBackupSubfolderDocId(tree, subs[i]);
                    recoverFolderInterrupted(tree, dirId, subs[i], bases[i], i == 1, recovered, problems);
                } catch (Exception e) {
                    addQuiet(problems, subs[i] + ": " + (e.getMessage() == null ? "백업 폴더를 확인할 수 없습니다." : e.getMessage()));
                }
            }
        } catch (Exception e) {
            addQuiet(problems, "백업 폴더를 확인할 수 없습니다.");
        }
        putQuiet(out, "recovered", recovered); putQuiet(out, "problems", problems);
        return out.toString();
    }

    // 복원 성공 + 내부 저장 확인 뒤에만 호출된다. 복원 전 안전 백업을 최신 maxKeep 개만 남기고 정리한다.
    private String pruneSafetyBackupsInternal(String type, int maxKeep) {
        JSONObject out = new JSONObject();
        try {
            Uri tree = getBackupTreeUri();
            if (tree == null) { putQuiet(out, "deleted", 0); return out.toString(); }
            boolean blog = "blog".equals(type);
            String subfolder = blog ? "블로그 백업" : "전체 백업";
            String dirId = ensureBackupSubfolderDocId(tree, subfolder);
            List<BackupChild> children = listBackupDirChildren(tree, dirId);
            String wantPrefix = SAFETY_BACKUP_PREFIX + (blog ? "블로그" : "전체") + "_";
            List<BackupChild> safety = new ArrayList<BackupChild>();
            for (BackupChild b : children) {
                if (!isSafetyBackupName(b.name)) continue;
                String n = b.name;
                try { n = java.text.Normalizer.normalize(b.name, java.text.Normalizer.Form.NFC); } catch (Exception ignored) { }
                if (n.startsWith(wantPrefix)) safety.add(b);
            }
            java.util.Collections.sort(safety, (a, b) -> {
                int c = Long.compare(b.modified, a.modified);
                if (c != 0) return c;
                return b.name.compareTo(a.name);
            });
            // v3.0.4: maxKeep=0 이면 복원 성공 뒤 안전 백업을 모두 지운다(고정 백업 파일은 대상 아님).
            int keep = Math.max(0, maxKeep);
            int deleted = 0;
            for (int i = keep; i < safety.size(); i++) {
                try { DocumentsContract.deleteDocument(getContentResolver(), DocumentsContract.buildDocumentUriUsingTree(tree, safety.get(i).id)); deleted++; } catch (Exception ignored) { }
            }
            putQuiet(out, "deleted", deleted);
            putQuiet(out, "kept", Math.min(keep, safety.size()));
        } catch (Exception e) {
            putQuiet(out, "deleted", 0);
            putQuiet(out, "error", e.getMessage() == null ? "정리 실패" : e.getMessage());
        }
        return out.toString();
    }

    /* v3.2.0: 이번 복원에서 만든 안전 백업 파일 이름만 골라 정리한다. 과거 실패 복원의 안전 백업·고정 백업·수동 백업은 보호. */
    private String pruneSafetyBackupsNamedInternal(String type, String namesJson) {
        JSONObject out = new JSONObject();
        try {
            Uri tree = getBackupTreeUri();
            if (tree == null) { putQuiet(out, "deleted", 0); return out.toString(); }
            java.util.Set<String> wanted = new java.util.HashSet<String>();
            try {
                org.json.JSONArray arr = new org.json.JSONArray(namesJson == null ? "[]" : namesJson);
                for (int i = 0; i < arr.length(); i++) {
                    String n = arr.optString(i, "");
                    try { n = java.text.Normalizer.normalize(n, java.text.Normalizer.Form.NFC); } catch (Exception ignored) { }
                    if (isSafetyBackupName(n)) wanted.add(n);
                }
            } catch (Exception ignored) { }
            if (wanted.isEmpty()) { putQuiet(out, "deleted", 0); return out.toString(); }
            boolean blog = "blog".equals(type);
            String subfolder = blog ? "블로그 백업" : "전체 백업";
            String dirId = ensureBackupSubfolderDocId(tree, subfolder);
            List<BackupChild> children = listBackupDirChildren(tree, dirId);
            String wantPrefix = SAFETY_BACKUP_PREFIX + (blog ? "블로그" : "전체") + "_";
            int deleted = 0;
            for (BackupChild b : children) {
                String n = b.name;
                try { n = java.text.Normalizer.normalize(b.name, java.text.Normalizer.Form.NFC); } catch (Exception ignored) { }
                if (!n.startsWith(wantPrefix) || !isSafetyBackupName(n)) continue;
                if (!wanted.contains(n)) continue;
                try { DocumentsContract.deleteDocument(getContentResolver(), DocumentsContract.buildDocumentUriUsingTree(tree, b.id)); deleted++; } catch (Exception ignored) { }
            }
            putQuiet(out, "deleted", deleted);
        } catch (Exception e) {
            putQuiet(out, "deleted", 0);
            putQuiet(out, "error", e.getMessage() == null ? "정리 실패" : e.getMessage());
        }
        return out.toString();
    }

    private void savePendingZipToBackupFolder(Uri treeUri) {
        // v3.0.3: 백업 저장은 한 번에 하나만 실행한다. (복원 준비 중이면 중단 안내)
        if (!backupSaveBusy.compareAndSet(false, true)) {
            failPendingBackup("다른 백업 또는 복원 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.");
            return;
        }
        try {
            File source = pendingSaveFile;
            if (source == null || !source.exists()) {
                failPendingBackup("생성된 백업 파일을 찾을 수 없습니다.");
                return;
            }
            Uri tempUri = null;
            Uri prevUri = null;
            Uri replacedUri = null;
            String managedFinalName = null;
            try {
                final String requested = (pendingSaveName == null || pendingSaveName.trim().isEmpty()) ? MANAGED_GENERAL_BACKUP_NAME : pendingSaveName.trim();
                final boolean safetyArchive = isSafetyBackupName(requested);
                final boolean blogArchive = requested.startsWith("블로그백업") || (safetyArchive && requested.contains("블로그"));
                final boolean generalArchive = requested.startsWith("전체백업") || (safetyArchive && requested.contains("전체"));
                if (blogArchive || generalArchive) {
                    // v2.9.2: 창작소/전체 백업/전체백업.zip · 창작소/블로그 백업/블로그백업.zip — 고정 파일명 1개만 유지.
                    // v3.0.3: 복원 전 안전 백업(복원전_안전백업_전체/블로그_…)은 고정 파일과 다른 이름으로 같은 폴더에 보관한다.
                    final String subfolder = blogArchive ? "블로그 백업" : "전체 백업";
                    final String baseName = blogArchive ? "블로그백업" : "전체백업";
                    String finalName = blogArchive ? MANAGED_BLOG_BACKUP_NAME : MANAGED_GENERAL_BACKUP_NAME;
                    if (safetyArchive) {
                        // 같은 초에 두 번 저장되어 이름이 겹치면 _2, _3 …을 붙인다. (고정 백업 파일은 건드리지 않음)
                        String base = requested.replaceAll("(?i)\\.zip$", "");
                        String candidate = requested;
                        for (int i = 2; i < 1000; i++) {
                            String probeDir = ensureBackupSubfolderDocId(treeUri, subfolder);
                            if (findChildDocId(treeUri, probeDir, candidate) == null) break;
                            candidate = base + "_" + i + ".zip";
                        }
                        finalName = candidate;
                    } else {
                        managedFinalName = finalName;
                    }
                    final long stamp = System.currentTimeMillis();
                    String dirId = ensureBackupSubfolderDocId(treeUri, subfolder);
                    Uri dirUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, dirId);

                    // ⓪ 캐시의 새 ZIP 원본부터 전체 무결성 검증(JSON·형식/범위·매니페스트↔첨부·CRC·잘못된 항목). 실패하면 기존 백업은 손대지 않는다.
                    verifyZipFileDeep(source, Boolean.valueOf(blogArchive));

                    // ① 새 백업은 먼저 숨김 임시 파일(.전체백업_pending_<ts>.zip.tmp)에 기록한다. 이 단계까지 기존 백업은 손대지 않는다.
                    final String tempBase = safetyArchive ? finalName.replaceAll("(?i)\\.zip$", "") : baseName;
                    tempUri = DocumentsContract.createDocument(getContentResolver(), dirUri, "application/zip", "." + tempBase + "_pending_" + stamp + ".zip.tmp");
                    if (tempUri == null) throw new Exception("임시 백업 파일을 만들 수 없습니다.");
                    if (!copyFileToUri(source, tempUri)) throw new Exception("백업 파일을 저장하지 못했습니다. (저장 공간 부족 또는 쓰기 권한을 확인해 주세요)");
                    // ② 외부 저장소에 실제로 기록된 임시 파일도 전체 무결성 검증을 통과해야만 교체한다. 실패하면 catch에서 임시 파일만 지우고 기존 파일은 그대로 둔다.
                    if (!verifyBackupUri(tempUri)) throw new Exception("새 백업 파일 검증에 실패했습니다.");

                    // ③ 기존 고정 파일은 삭제하지 않고 .prev 임시 이름으로 옮겨 둔다. 옮기지 못하면 교체를 중단해 기존 파일을 지킨다.
                    //    (복원 전 안전 백업은 고정 백업 파일을 절대 건드리지 않는다)
                    if (!safetyArchive) {
                        String oldDocId = findChildDocId(treeUri, dirId, finalName);
                        Uri oldUri = oldDocId == null ? null : DocumentsContract.buildDocumentUriUsingTree(treeUri, oldDocId);
                        if (oldUri != null) {
                            Uri movedOld = null;
                            try { movedOld = DocumentsContract.renameDocument(getContentResolver(), oldUri, "." + baseName + "_prev_" + stamp + ".zip.tmp"); } catch (Exception ignored) { }
                            if (movedOld == null) throw new Exception("기존 백업 파일을 안전하게 보관하지 못해 교체를 중단했습니다.");
                            prevUri = movedOld;
                        }
                    }

                    // ④ 임시 파일을 고정 이름으로 변경한다. 이름 변경이 안 되면 복사 fallback(생성 → 복사 → 검증)으로 교체한다.
                    Uri finalUri = null;
                    try { finalUri = DocumentsContract.renameDocument(getContentResolver(), tempUri, finalName); } catch (Exception ignored) { }
                    if (finalUri != null) {
                        tempUri = null;
                    } else {
                        finalUri = copyBackupDocument(tempUri, dirUri, finalName);
                        if (finalUri == null) throw new Exception("백업 파일 이름을 정하지 못했습니다.");
                        try { DocumentsContract.deleteDocument(getContentResolver(), tempUri); } catch (Exception ignored) { }
                        tempUri = null;
                    }
                    replacedUri = finalUri;
                    // v3.0.3: 최종 이름으로 실제 기록된 파일도 다시 전체 검증한다. 실패하면 방금 쓴 파일만 지우고 기존 백업을 되돌린다.
                    if (!verifyBackupUri(finalUri)) throw new Exception("저장된 백업 파일 검증에 실패했습니다.");

                    // ⑤ 교체가 완전히 확인된 뒤에만 옮겨 둔 기존 백업을 지우고, 이전 자동 백업 파일·남은 임시 파일을 정리한다.
                    if (!safetyArchive) {
                        if (prevUri != null) {
                            try { DocumentsContract.deleteDocument(getContentResolver(), prevUri); } catch (Exception ignored) { }
                            prevUri = null;
                        }
                        cleanupOldAutoBackups(treeUri, dirId, baseName);
                        cleanupBackupTempFiles(treeUri, dirId);
                    }
                    cleanupPendingBackupFile();
                    evalJs("window.zipBackupFileSaved&&window.zipBackupFileSaved(" + JSONObject.quote(finalName) + ")");
                    return;
                }
                String treeId = DocumentsContract.getTreeDocumentId(treeUri);
                Uri parentUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, treeId);
                final String targetName = (pendingSaveName == null || pendingSaveName.trim().isEmpty()) ? "Suni_Backup.zip" : pendingSaveName;
                final boolean managedMainBackup = "Suni_Backup.zip".equals(targetName);
                String tempBase = targetName.replaceAll("(?i)\\.zip$", "");
                String tempName = tempBase + "_new_" + System.currentTimeMillis() + ".zip";
                tempUri = DocumentsContract.createDocument(getContentResolver(), parentUri, "application/zip", tempName);
                if (tempUri == null) throw new Exception("임시 백업 파일을 만들 수 없습니다.");
                if (!copyFileToUri(source, tempUri)) throw new Exception("백업 파일을 저장하지 못했습니다.");
                if (!verifyBackupUri(tempUri)) throw new Exception("새 백업 파일 검증에 실패했습니다.");

                // 새 파일이 완전히 저장/검증된 뒤에만 기존 앱 관리 백업을 교체합니다.
                android.content.SharedPreferences prefs = getSharedPreferences("creative_studio_prefs", MODE_PRIVATE);
                Uri oldUri = null;
                if (managedMainBackup) {
                    String oldManaged = prefs.getString("managed_backup_uri", "");
                    String oldTree = prefs.getString("managed_backup_tree_uri", "");
                    boolean sameManagedFolder = treeUri.toString().equals(oldTree);
                    if (sameManagedFolder && oldManaged != null && !oldManaged.isEmpty()) {
                        try { oldUri = Uri.parse(oldManaged); } catch (Exception ignored) { }
                    }
                    if (oldUri == null && sameManagedFolder) oldUri = findChildDocument(treeUri, targetName);
                } else {
                    // PreRestore_Backup.zip 같은 보조 안전 백업은 메인 관리 백업과 독립적으로 교체합니다.
                    oldUri = findChildDocument(treeUri, targetName);
                }

                if (oldUri != null && !oldUri.equals(tempUri)) {
                    try { DocumentsContract.deleteDocument(getContentResolver(), oldUri); } catch (Exception ignored) { }
                }

                Uri finalUri = tempUri;
                try {
                    Uri renamed = DocumentsContract.renameDocument(getContentResolver(), tempUri, targetName);
                    if (renamed != null) finalUri = renamed;
                } catch (Exception ignored) { }

                if (managedMainBackup) {
                    prefs.edit()
                            .putString("managed_backup_uri", finalUri.toString())
                            .putString("managed_backup_tree_uri", treeUri.toString())
                            .apply();
                }

                cleanupPendingBackupFile();
                final String callbackName = targetName;
                evalJs("window.zipBackupFileSaved&&window.zipBackupFileSaved(" + JSONObject.quote(callbackName) + ")");
            } catch (Exception e) {
                if (tempUri != null) {
                    try { DocumentsContract.deleteDocument(getContentResolver(), tempUri); } catch (Exception ignored) { }
                }
                if (replacedUri != null) {
                    // 방금 만든 파일이 최종 검증·저장 확인에서 실패한 경우에만 지운다. (기존 백업은 prevUri로 보존)
                    try { DocumentsContract.deleteDocument(getContentResolver(), replacedUri); } catch (Exception ignored) { }
                }
                // 교체 도중 실패해 .prev로 옮겨 둔 기존 백업이 있으면 원래 고정 이름으로 되돌린다.
                if (prevUri != null && managedFinalName != null) {
                    try { DocumentsContract.renameDocument(getContentResolver(), prevUri, managedFinalName); } catch (Exception ignored) { }
                }
                failPendingBackup(friendlyBackupError(e));
            }
        } finally {
            backupSaveBusy.set(false);
        }
    }


    private void launchBackupFolderPicker(boolean changeOnly) {
        backupFolderChangeOnly = changeOnly;
        runOnUiThread(() -> {
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION |
                    Intent.FLAG_GRANT_WRITE_URI_PERMISSION |
                    Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION |
                    Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
            startActivityForResult(intent, REQ_BACKUP_DIR);
        });
    }

    private void saveBytes(String fileName, String mime, byte[] bytes) {
        pendingSaveBytes = bytes;
        pendingSaveName = fileName == null || fileName.isEmpty() ? "file" : fileName;
        pendingSaveMime = mime == null || mime.isEmpty() ? "application/octet-stream" : mime;
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(pendingSaveMime);
        intent.putExtra(Intent.EXTRA_TITLE, pendingSaveName);
        startActivityForResult(intent, REQ_SAVE);
    }


    private File projectMusicDir() {
        File dir = new File(getFilesDir(), "project_music");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    private File projectMusicFile(String internalId) {
        if (internalId == null || !internalId.matches("^[0-9a-fA-F]{64}$")) return null;
        return new File(projectMusicDir(), internalId.toLowerCase(java.util.Locale.ROOT) + ".bin");
    }

    private static String hex(byte[] bytes) {
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) sb.append(String.format(java.util.Locale.ROOT, "%02x", b & 0xff));
        return sb.toString();
    }

    private JSONObject importProjectMusicUri(Uri uri) throws Exception {
        if (uri == null) throw new Exception("음악 파일을 찾을 수 없습니다.");
        String name = "music";
        String mime = getContentResolver().getType(uri);
        long declaredSize = 0L;
        try (Cursor c = getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE}, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int nc = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                int sc = c.getColumnIndex(OpenableColumns.SIZE);
                if (nc >= 0 && c.getString(nc) != null) name = c.getString(nc);
                if (sc >= 0 && !c.isNull(sc)) declaredSize = c.getLong(sc);
            }
        } catch (Exception ignored) { }

        String title = name, artist = ""; long duration = 0L;
        MediaMetadataRetriever mmr = new MediaMetadataRetriever();
        try {
            mmr.setDataSource(this, uri);
            String v = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE); if (v != null && !v.trim().isEmpty()) title = v;
            v = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST); if (v != null && !"<unknown>".equalsIgnoreCase(v)) artist = v;
            v = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION); if (v != null) try { duration = Long.parseLong(v); } catch (Exception ignored) { }
            if (mime == null || mime.isEmpty()) mime = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_MIMETYPE);
        } catch (Exception ignored) { } finally { try { mmr.release(); } catch (Exception ignored) { } }

        File tmp = File.createTempFile("project_music_", ".tmp", getCacheDir());
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        long actualSize = 0L;
        try (InputStream in = getContentResolver().openInputStream(uri); OutputStream out = new FileOutputStream(tmp)) {
            if (in == null) throw new Exception("음악 파일을 열 수 없습니다.");
            byte[] buffer = new byte[256 * 1024]; int n;
            while ((n = in.read(buffer)) >= 0) { if (n == 0) continue; digest.update(buffer, 0, n); out.write(buffer, 0, n); actualSize += n; }
        } catch (Exception e) { tmp.delete(); throw e; }
        String internalId = hex(digest.digest());
        File target = projectMusicFile(internalId);
        if (target == null) { tmp.delete(); throw new Exception("내부 음악 ID 생성 실패"); }
        if (!target.exists()) {
            if (!tmp.renameTo(target)) {
                try (InputStream in = new FileInputStream(tmp); OutputStream out = new FileOutputStream(target)) {
                    byte[] b = new byte[256 * 1024]; int n; while ((n = in.read(b)) >= 0) out.write(b, 0, n);
                }
                tmp.delete();
            }
        } else tmp.delete();

        JSONObject o = new JSONObject();
        o.put("internalMusicId", internalId);
        o.put("sourceUri", uri.toString());
        String last = uri.getLastPathSegment();
        if (last != null && last.matches("\\d+")) o.put("mediaStoreId", last); else o.put("mediaStoreId", "");
        o.put("name", name); o.put("title", title == null ? name : title); o.put("artist", artist == null ? "" : artist);
        o.put("mime", mime == null ? "audio/*" : mime);
        o.put("size", actualSize > 0 ? actualSize : Math.max(0, declaredSize));
        o.put("duration", Math.max(0, duration));
        return o;
    }

    private WebResourceResponse blogVideoResponse(Uri uri,java.util.Map<String,String> requestHeaders)throws Exception{
        File f=projectMusicFile(uri.getLastPathSegment());if(f==null||!f.isFile())throw new java.io.FileNotFoundException();
        long total=f.length(),start=0,end=total-1;String range=null;
        for(java.util.Map.Entry<String,String> h:requestHeaders.entrySet())if("Range".equalsIgnoreCase(h.getKey()))range=h.getValue();
        java.util.Map<String,String> headers=new java.util.HashMap<>();headers.put("Accept-Ranges","bytes");headers.put("Cache-Control","no-store");
        boolean partial=range!=null;
        if(partial){
            java.util.regex.Matcher m=java.util.regex.Pattern.compile("bytes=([0-9]*)-([0-9]*)").matcher(range);
            if(!m.matches())start=total;
            else if(m.group(1).isEmpty()){long suffix=Long.parseLong(m.group(2));start=Math.max(0,total-suffix);}
            else{start=Long.parseLong(m.group(1));if(!m.group(2).isEmpty())end=Math.min(end,Long.parseLong(m.group(2)));}
            if(start>=total||start>end){headers.put("Content-Range","bytes */"+total);return new WebResourceResponse("text/plain",null,416,"Range Not Satisfiable",headers,new java.io.ByteArrayInputStream(new byte[0]));}
            headers.put("Content-Range","bytes "+start+"-"+end+"/"+total);
        }
        final long length=end-start+1;headers.put("Content-Length",String.valueOf(length));
        FileInputStream in=new FileInputStream(f);try{in.getChannel().position(start);}catch(Exception e){in.close();throw e;}
        InputStream bounded=new java.io.FilterInputStream(in){
            private long remaining=length;
            @Override public int read()throws java.io.IOException{if(remaining<=0)return -1;int n=super.read();if(n>=0)remaining--;return n;}
            @Override public int read(byte[] b,int off,int len)throws java.io.IOException{if(len==0)return 0;if(remaining<=0)return -1;int n=super.read(b,off,(int)Math.min(remaining,len));if(n>0)remaining-=n;return n;}
            @Override public long skip(long n)throws java.io.IOException{long skipped=super.skip(Math.min(remaining,n));remaining-=skipped;return skipped;}
            @Override public int available()throws java.io.IOException{return (int)Math.min(remaining,super.available());}
        };
        String mime=uri.getQueryParameter("mime");if(mime==null||!mime.matches("video/[a-zA-Z0-9.+-]+"))mime="video/mp4";
        return new WebResourceResponse(mime,null,partial?206:200,partial?"Partial Content":"OK",headers,bounded);
    }
    private void blogMediaFailed(String token,String message){
        evalJs("window.onBlogMediaFailed&&window.onBlogMediaFailed("+JSONObject.quote(token)+","+JSONObject.quote(message)+")");
    }
    private void importBlogMediaAsync(Uri uri,String kind,String token){
        new Thread(()->{
            try{
                JSONObject meta;
                if("video".equals(kind))meta=importBlogVideoUri(uri);
                else if("audio".equals(kind)){
                    String mime=getContentResolver().getType(uri);
                    if(mime!=null&&!mime.startsWith("audio/")&&!mime.equals("application/octet-stream"))throw new Exception("음악 파일을 선택해 주세요.");
                    meta=importProjectMusicUri(uri);meta.put("sourceUri","");
                }else throw new Exception("지원하지 않는 첨부 형식입니다.");
                evalJs("window.onBlogMediaPicked&&window.onBlogMediaPicked("+JSONObject.quote(token)+","+JSONObject.quote(meta.toString())+")");
            }catch(Exception e){blogMediaFailed(token,e.getMessage()==null?"첨부 파일 등록 실패":e.getMessage());}
        }).start();
    }
    private JSONObject importBlogVideoUri(Uri uri)throws Exception{
        String name=queryDisplayName(uri),mime=getContentResolver().getType(uri);long duration=0;
        MediaMetadataRetriever mmr=new MediaMetadataRetriever();
        try{
            mmr.setDataSource(this,uri);
            if(!"yes".equalsIgnoreCase(mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_VIDEO)))throw new Exception("영상 파일을 선택해 주세요.");
            duration=Long.parseLong(mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION));
            String detected=mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_MIMETYPE);
            if(detected!=null&&detected.startsWith("video/"))mime=detected;
        }finally{try{mmr.release();}catch(Exception ignored){}}
        if(duration<=0||duration>1800000L)throw new Exception("영상은 30분 이내만 등록할 수 있습니다.");
        if(mime==null||!mime.startsWith("video/"))mime="video/mp4";
        File tmp=File.createTempFile("blog_video_",".tmp",getCacheDir());long size=0;
        try{
            MessageDigest digest=MessageDigest.getInstance("SHA-256");
            try(InputStream in=getContentResolver().openInputStream(uri);OutputStream out=new FileOutputStream(tmp)){
                if(in==null)throw new Exception("영상 파일을 열 수 없습니다.");
                byte[] buffer=new byte[256*1024];int n;
                while((n=in.read(buffer))!=-1){if(n==0)continue;if(tmp.getUsableSpace()<n+8L*1024*1024)throw new Exception("저장 공간이 부족합니다.");digest.update(buffer,0,n);out.write(buffer,0,n);size+=n;}
            }
            if(size==0)throw new Exception("빈 영상 파일입니다.");
            String id=hex(digest.digest());File target=projectMusicFile(id);
            synchronized(this){if(!target.exists()&&!tmp.renameTo(target))throw new Exception("영상 파일을 저장하지 못했습니다.");}
            JSONObject m=new JSONObject();m.put("internalVideoId",id);m.put("name",name.isEmpty()?"동영상":name);m.put("title",m.optString("name"));m.put("mime",mime);m.put("duration",duration);m.put("size",size);return m;
        }finally{tmp.delete();}
    }
    private void collectBlogMediaIds(Object value,Set<String> out){
        if(value instanceof JSONObject){JSONObject o=(JSONObject)value;String kind=o.optString("blogMediaKind");String id=o.optString("video".equals(kind)?"internalVideoId":"internalMusicId");if(("audio".equals(kind)||"video".equals(kind))&&id.matches("[a-f0-9]{64}"))out.add(id);java.util.Iterator<String> it=o.keys();while(it.hasNext())collectBlogMediaIds(o.opt(it.next()),out);}
        else if(value instanceof JSONArray){JSONArray a=(JSONArray)value;for(int i=0;i<a.length();i++)collectBlogMediaIds(a.opt(i),out);}
    }
    private void validateBlogMediaBackup(JSONObject parsed)throws Exception{
        Set<String> ids=new HashSet<>();collectBlogMediaIds(parsed,ids);
        for(String id:ids){File f=new File(restoreProjectMusicTempDir,id+".bin");if(!f.isFile())throw new Exception("백업에 음악·영상 파일이 누락되었습니다.");}
    }

    private boolean uriReadable(String uriText) {
        if (uriText == null || uriText.trim().isEmpty()) return false;
        try (android.content.res.AssetFileDescriptor afd = getContentResolver().openAssetFileDescriptor(Uri.parse(uriText), "r")) { return afd != null; }
        catch (Exception e) { return false; }
    }

    private String resolveProjectMusicUri(JSONObject meta) {
        String source = meta.optString("sourceUri", "");
        File f = projectMusicFile(meta.optString("internalMusicId", ""));
        if (f != null && f.isFile()) return Uri.fromFile(f).toString();
        if (uriReadable(source)) return source;
        return "";
    }

    private void collectInternalMusicIds(Object value, Set<String> out) {
        if (value instanceof JSONObject) {
            JSONObject o = (JSONObject)value;
            String videoId=o.optString("internalVideoId", "");if(videoId.matches("^[0-9a-fA-F]{64}$"))out.add(videoId.toLowerCase(java.util.Locale.ROOT));
            String id = o.optString("internalMusicId", "");
            if (id.matches("^[0-9a-fA-F]{64}$")) out.add(id.toLowerCase(java.util.Locale.ROOT));
            java.util.Iterator<String> it = o.keys();
            while (it.hasNext()) {
                String k = it.next();
                // v3.0.3: 최근 수정 이력·최근 본 항목 스냅샷은 파생 데이터라 기기 음악·영상 백업 대상에서 제외한다.
                if ("editHistory".equals(k) || "recentViews".equals(k)) continue;
                collectInternalMusicIds(o.opt(k), out);
            }
        } else if (value instanceof JSONArray) {
            JSONArray a = (JSONArray)value;
            for (int i=0;i<a.length();i++) collectInternalMusicIds(a.opt(i), out);
        }
    }

    private void addProjectMusicFilesToActiveZip() throws Exception {
        if (activeZipOut == null) return;
        byte[] buffer = new byte[256 * 1024];
        for (String id : activeProjectMusicBackupIds) {
            File f = projectMusicFile(id);
            // v3.0.3: 필요한 기기 음악·영상 파일이 사라졌으면 조용히 건너끄지 않고 백업 실패로 처리한다.
            if (f == null || !f.isFile()) throw new Exception("기기에 저장된 음악·동영상 파일을 찾을 수 없습니다.");
            ZipEntry e = new ZipEntry("internal_music/" + id + ".bin"); activeZipOut.putNextEntry(e);
            try (InputStream in = new FileInputStream(f)) { int n; while ((n=in.read(buffer))>=0) activeZipOut.write(buffer,0,n); }
            activeZipOut.closeEntry();
        }
    }

    // A general restore must not stage or validate media belonging only to old blog projects.
    // Keep the original metadata for the WebView's independent restore filtering.
    private JSONObject generalRestoreMediaScope(JSONObject source) throws Exception {
        JSONObject result = new JSONObject(source.toString());
        Set<String> blogIds = new HashSet<>();
        JSONArray projects = result.optJSONArray("projects");
        if (projects != null) for (int i = 0; i < projects.length(); i++) {
            JSONObject p = projects.optJSONObject(i);
            if (p != null && "blog".equals(p.optString("projectType"))) blogIds.add(p.optString("id"));
        }
        JSONArray blogs = result.optJSONArray("standaloneBlogs");
        if (blogs != null) for (int i = 0; i < blogs.length(); i++) {
            JSONObject p = blogs.optJSONObject(i);
            if (p != null) blogIds.add(p.optString("id"));
        }
        JSONArray trash = result.optJSONArray("trash");
        if (trash != null) for (int i = 0; i < trash.length(); i++) {
            JSONObject t = trash.optJSONObject(i);
            JSONObject d = t == null ? null : t.optJSONObject("data");
            JSONObject p = d == null ? null : d.optJSONObject("project");
            if (t != null && "project".equals(t.optString("kind")) && p != null && "blog".equals(p.optString("projectType"))) blogIds.add(p.optString("id"));
        }
        blogIds.remove("");
        result.remove("standaloneBlogs");
        java.util.Iterator<String> keys = result.keys();
        while (keys.hasNext()) {
            String key = keys.next();
            JSONArray rows = result.optJSONArray(key);
            if (rows == null) continue;
            JSONArray kept = new JSONArray();
            for (int i = 0; i < rows.length(); i++) {
                Object item = rows.opt(i);
                JSONObject row = rows.optJSONObject(i);
                boolean exclude = false;
                if (row != null) {
                    if ("projects".equals(key)) exclude = "blog".equals(row.optString("projectType"));
                    else if ("trash".equals(key)) {
                        JSONObject d = row.optJSONObject("data");
                        if (d != null && "project".equals(row.optString("kind"))) {
                            JSONObject p = d.optJSONObject("project");
                            exclude = p != null && ("blog".equals(p.optString("projectType")) || blogIds.contains(p.optString("id")));
                        } else if (d != null) exclude = blogIds.contains(d.optString("project")) || blogIds.contains(d.optString("projectId"));
                    } else exclude = blogIds.contains(row.optString("project")) || blogIds.contains(row.optString("projectId"));
                }
                if (!exclude) kept.put(item);
            }
            result.put(key, kept);
        }
        return result;
    }

    private void stageProjectMusicFromRestoreZip(Set<String> allowedIds) throws Exception {
        if (restoreZipFile == null) return;
        if (restoreProjectMusicTempDir != null) { File[] old=restoreProjectMusicTempDir.listFiles(); if(old!=null)for(File f:old)f.delete(); restoreProjectMusicTempDir.delete(); }
        restoreProjectMusicTempDir = new File(getCacheDir(), "restore_project_music_" + System.currentTimeMillis()); restoreProjectMusicTempDir.mkdirs();
        java.util.Enumeration<? extends ZipEntry> en = restoreZipFile.entries(); byte[] buffer = new byte[256*1024];
        while (en.hasMoreElements()) {
            ZipEntry e=en.nextElement(); String n=e.getName();
            if (e.isDirectory() || !n.startsWith("internal_music/")) continue;
            String fileName=n.substring("internal_music/".length());
            if (!fileName.matches("^[0-9a-fA-F]{64}\\.bin$")) continue;
            if (!allowedIds.contains(fileName.substring(0, 64).toLowerCase(java.util.Locale.ROOT))) continue;
            File outFile=new File(restoreProjectMusicTempDir,fileName);
            MessageDigest digest=MessageDigest.getInstance("SHA-256");try(InputStream in=restoreZipFile.getInputStream(e); OutputStream out=new FileOutputStream(outFile)){int r;while((r=in.read(buffer))>=0){digest.update(buffer,0,r);out.write(buffer,0,r);}}if(!fileName.equalsIgnoreCase(hex(digest.digest())+".bin"))throw new Exception("음악·영상 백업 파일이 손상되었습니다.");
        }
    }

    private boolean commitRestoredProjectMusicFiles() {
        if (restoreProjectMusicTempDir == null || !restoreProjectMusicTempDir.exists()) return true;
        File[] files=restoreProjectMusicTempDir.listFiles(); if(files!=null)for(File src:files){
            String n=src.getName(); if(!n.matches("^[0-9a-fA-F]{64}\\.bin$"))continue;
            File dst=new File(projectMusicDir(),n); if(dst.exists()){src.delete();continue;}
            if(!src.renameTo(dst))return false;
        }
        restoreProjectMusicTempDir.delete(); restoreProjectMusicTempDir=null;return true;
    }

    private void discardStagedProjectMusicFiles() {
        if (restoreProjectMusicTempDir == null) return; File[] fs=restoreProjectMusicTempDir.listFiles(); if(fs!=null)for(File f:fs)f.delete(); restoreProjectMusicTempDir.delete(); restoreProjectMusicTempDir=null;
    }

    private class NativeBridge {
        @JavascriptInterface public String getProjectAlarm(String id) { return ProjectAlarm.get(MainActivity.this,id).toString(); }
        @JavascriptInterface public String saveProjectAlarm(String json) { return ProjectAlarm.save(MainActivity.this,json); }
        @JavascriptInterface public void removeProjectAlarm(String id) { ProjectAlarm.remove(MainActivity.this,id); }
        @JavascriptInterface public boolean hasProjectAlarmNotificationPermission() { return android.os.Build.VERSION.SDK_INT < 33 || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED; }
        @JavascriptInterface public boolean isProjectAlarmExact() { return android.os.Build.VERSION.SDK_INT < 31 || ((android.app.AlarmManager)getSystemService(ALARM_SERVICE)).canScheduleExactAlarms(); }
        @JavascriptInterface public void openProjectAlarmExactSettings() {
            if (android.os.Build.VERSION.SDK_INT < 31) return;
            runOnUiThread(() -> {
                try {
                    Intent settings = new Intent(android.provider.Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM);
                    settings.setData(Uri.parse("package:" + getPackageName()));
                    startActivity(settings);
                } catch (Exception ignored) {
                    try { startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); }
                    catch (Exception ignoredAgain) { }
                }
            });
        }
        @JavascriptInterface public void requestProjectAlarmNotificationPermission() { if(android.os.Build.VERSION.SDK_INT>=33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED) runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},REQ_PROJECT_ALARM_NOTIFICATION)); }

        // v3.0.2: 첫 실행 권한 설정 화면의 「알림」 항목 — 알림 권한(POST_NOTIFICATIONS·앱 알림 사용) + 정확한 알람(SCHEDULE_EXACT_ALARM)
        private boolean appNotificationsEnabled() {
            try {
                NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
                return nm == null || nm.areNotificationsEnabled();
            } catch (Exception ignored) { return true; }
        }

        @JavascriptInterface
        public boolean hasNotificationPermission() {
            if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false;
            return appNotificationsEnabled();
        }

        @JavascriptInterface
        public void requestNotificationPermission() {
            runOnUiThread(() -> {
                if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    SharedPreferences prefs = getSharedPreferences("creative_studio_prefs", MODE_PRIVATE);
                    boolean askedBefore = prefs.getBoolean("notification_permission_asked", false);
                    // 한 번도 물어본 적 없거나 다시 물어볼 수 있으면 시스템 팝업, 이미 영구 거부됐으면 앱 알림 설정 화면으로 안내
                    boolean canAskAgain = !askedBefore || shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS);
                    if (canAskAgain) {
                        prefs.edit().putBoolean("notification_permission_asked", true).apply();
                        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIFICATION_PERMISSION);
                    } else {
                        openNotificationSettings();
                    }
                    return;
                }
                // 권한은 있으나 앱 알림이 꺼져 있거나 Android 12 이하에서 알림이 차단된 경우 → 앱 알림 설정 화면으로 안내
                if (!appNotificationsEnabled()) openNotificationSettings();
            });
        }

        @JavascriptInterface
        public void openNotificationSettings() {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                    i.putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName());
                    startActivity(i);
                } catch (Exception ignored) {
                    try { startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); }
                    catch (Exception ignoredAgain) { }
                }
            });
        }

        @JavascriptInterface
        public boolean hasExactAlarmPermission() { return isProjectAlarmExact(); }

        @JavascriptInterface
        public void openExactAlarmSettings() { openProjectAlarmExactSettings(); }
        @JavascriptInterface
        public void openDocumentLibrary() {
            runOnUiThread(() -> webView.evaluateJavascript("(function(){var f=getComputedStyle(document.documentElement).getPropertyValue('--app-font');if(/Kkubulim/i.test(f))return 'mono';if(/PrettyNight|Fix21Pretty|Fix23Pretty/i.test(f))return 'light';if(/Nuri/i.test(f))return 'condensed';return localStorage.getItem('creativeStudioStoryHandFont')||'system';})()", value -> {
                String key="system";
                try { Object parsed=new org.json.JSONTokener(value).nextValue(); if(parsed instanceof String)key=(String)parsed; } catch(Exception ignored){}
                getSharedPreferences("creative_studio_prefs",MODE_PRIVATE).edit().putString("viewer_font",key).apply();
                startActivity(new Intent(MainActivity.this, DocumentLibraryActivity.class).putExtra("viewer_font",key));
            }));
        }
        @JavascriptInterface
        public void openVideoLibrary() {
            runOnUiThread(() -> webView.evaluateJavascript("(function(){var f=getComputedStyle(document.documentElement).getPropertyValue('--app-font');if(/Kkubulim/i.test(f))return 'mono';if(/PrettyNight|Fix21Pretty|Fix23Pretty/i.test(f))return 'light';if(/Nuri/i.test(f))return 'condensed';return localStorage.getItem('creativeStudioStoryHandFont')||'system';})()", value -> {
                String key="system";
                try { Object parsed=new org.json.JSONTokener(value).nextValue(); if(parsed instanceof String)key=(String)parsed; } catch(Exception ignored){}
                getSharedPreferences("creative_studio_prefs",MODE_PRIVATE).edit().putString("viewer_font",key).apply();
                startActivity(new Intent(MainActivity.this, VideoLibraryActivity.class).putExtra("viewer_font",key));
            }));
        }

        @JavascriptInterface
        public void setViewerFont(String key) {
            String safe = key == null ? "system" : key;
            getSharedPreferences("creative_studio_prefs", MODE_PRIVATE).edit().putString("viewer_font", safe).apply();
        }

        @JavascriptInterface
        public boolean hasMusicPermission() {
            return hasAudioPermission();
        }

        @JavascriptInterface
        public void requestMusicPermission() {
            requestAudioPermission();
        }

        @JavascriptInterface
        public boolean hasMusicNotificationPermission() {
            // v3.0.2: Android 13+ 권한뿐 아니라 앱 알림이 꺼져 있는 경우도 미허용으로 본다.
            if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false;
            return appNotificationsEnabled();
        }

        @JavascriptInterface
        public void requestMusicNotificationPermission() {
            if (android.os.Build.VERSION.SDK_INT < 33 || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) return;
            runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIFICATION_PERMISSION));
        }

        @JavascriptInterface
        public String getMusicLibrary() {
            return queryMusicLibraryJson();
        }

        // UI ordering and app-only hidden tracks apply to the playback queue as well.
        @JavascriptInterface
        public void setMusicLibraryPlaylist(String playlistJson) {
            try {
                JSONArray tracks = new JSONArray(playlistJson);
                if (tracks.length() > 30000) return;
                JSONArray allowed = new JSONArray();
                for (int i = 0; i < tracks.length(); i++) {
                    JSONObject track = tracks.optJSONObject(i);
                    if (track != null && track.optString("uri", "").startsWith("content://media/")) allowed.put(track);
                }
                musicLibraryCache = allowed.toString();
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public void deleteDeviceMusic(String jsonUris) {
            runOnUiThread(() -> {
                if (deviceMusicDeletionPending) return;
                if (android.os.Build.VERSION.SDK_INT < 30) {
                    evalJs("window.onDeviceMusicDeleted&&window.onDeviceMusicDeleted(false,'휴대폰 직접 삭제는 Android 11 이상에서 지원합니다. 앱에서만 삭제를 이용해 주세요.')");
                    return;
                }
                try {
                    JSONArray input = new JSONArray(jsonUris);
                    if (input.length() < 1 || input.length() > 100) throw new IllegalArgumentException("한 번에 1~100곡을 선택해 주세요.");
                    java.util.ArrayList<Uri> uris = new java.util.ArrayList<>();
                    java.util.HashSet<String> seen = new java.util.HashSet<>();
                    for (int i = 0; i < input.length(); i++) {
                        Uri uri = Uri.parse(input.getString(i));
                        // Never accept paths, app-private files, or arbitrary content providers.
                        if (!"content".equals(uri.getScheme()) || !"media".equals(uri.getAuthority()) ||
                                !uri.getPath().matches("/external/audio/media/[0-9]+")) {
                            throw new IllegalArgumentException("기기 음악 저장소에 있는 곡만 삭제할 수 있습니다.");
                        }
                        if (seen.add(uri.toString())) uris.add(uri);
                    }
                    android.app.PendingIntent approval = MediaStore.createDeleteRequest(getContentResolver(), uris);
                    deviceMusicDeletionPending = true;
                    startIntentSenderForResult(approval.getIntentSender(), REQ_DELETE_DEVICE_MUSIC, null, 0, 0, 0);
                } catch (Exception e) {
                    deviceMusicDeletionPending = false;
                    String message = e.getMessage() == null ? "음악 삭제 요청에 실패했습니다." : e.getMessage();
                    evalJs("window.onDeviceMusicDeleted&&window.onDeviceMusicDeleted(false," + JSONObject.quote(message) + ")");
                }
            });
        }

        @JavascriptInterface
        public void playMusic(String uri) {
            startMusicInService(uri);
        }

        @JavascriptInterface
        public void playHealingSound(String assetPath, String id, String title) {
            if (id == null || !id.matches("^(medieval|zoo|campfire|sleep|sparkle|timeless|fairytail)$")) return;
            String expected;
            if ("medieval".equals(id)) expected = "extras/pastime/audio/custom/medieval_tale.mp3";
            else if ("zoo".equals(id)) expected = "extras/pastime/audio/custom/zoo_piano.mp3";
            else if ("campfire".equals(id)) expected = "extras/pastime/audio/custom/campfire_fantasy.mp3";
            else if ("sleep".equals(id)) expected = "extras/pastime/audio/custom/sleep_lullaby.mp3";
            else if ("sparkle".equals(id)) expected = "extras/pastime/audio/custom/sparkle_piano.mp3";
            else if ("timeless".equals(id)) expected = "extras/pastime/audio/custom/timeless_heart.mp3";
            else expected = "extras/pastime/audio/custom/fairy_tail.mp3";
            if (assetPath == null || !expected.equals(assetPath)) return;
            try {
                JSONArray arr = new JSONArray();
                JSONObject t = new JSONObject();
                String uri = "healing://" + id;
                t.put("uri", uri);
                t.put("title", title == null || title.trim().isEmpty() ? "힐링 사운드" : title);
                t.put("artist", "힐링 사운드");
                t.put("duration", 10000);
                arr.put(t);
                Intent i = musicServiceIntent(MusicPlaybackService.ACTION_PLAY_URI)
                        .putExtra("uri", uri)
                        .putExtra("playlist", arr.toString())
                        .putExtra("shuffle", false)
                        // Healing tracks loop at the MediaPlayer level; keep the normal music repeat mode untouched.
                        .putExtra("repeat", musicRepeatMode)
                        .putExtra("color", musicAccentColor)
                        .putExtra("dark", musicAppearanceDark);
                sendMusicService(i, true);
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public void pauseMusic() {
            if (MusicPlaybackService.isRunning()) sendMusicService(musicServiceIntent(MusicPlaybackService.ACTION_PAUSE), false);
        }

        @JavascriptInterface
        public void resumeMusic() {
            boolean running = MusicPlaybackService.isRunning();
            sendMusicService(musicServiceIntent(MusicPlaybackService.ACTION_RESUME), !running);
        }

        @JavascriptInterface
        public void nextMusic() {
            boolean running = MusicPlaybackService.isRunning();
            sendMusicService(musicServiceIntent(MusicPlaybackService.ACTION_NEXT), !running);
        }

        @JavascriptInterface
        public void previousMusic() {
            boolean running = MusicPlaybackService.isRunning();
            sendMusicService(musicServiceIntent(MusicPlaybackService.ACTION_PREVIOUS), !running);
        }

        @JavascriptInterface
        public void stopMusic() {
            if (MusicPlaybackService.isRunning()) sendMusicService(musicServiceIntent(MusicPlaybackService.ACTION_STOP), false);
        }

        @JavascriptInterface
        public boolean isMusicServiceRunning() {
            return MusicPlaybackService.isRunning();
        }

        @JavascriptInterface
        public String getMusicState() {
            return MusicPlaybackService.stateJson(MainActivity.this);
        }

        @JavascriptInterface
        public void seekMusic(int positionMs) {
            if (MusicPlaybackService.isRunning()) sendMusicService(musicServiceIntent(MusicPlaybackService.ACTION_SEEK).putExtra("position", Math.max(0, positionMs)), false);
        }

        @JavascriptInterface
        public int getMusicPosition() {
            return MusicPlaybackService.currentPosition();
        }

        @JavascriptInterface
        public int getMusicDuration() {
            return MusicPlaybackService.currentDuration();
        }

        @JavascriptInterface
        public boolean isMusicPlaying() {
            return MusicPlaybackService.isPlayingNow();
        }

        @JavascriptInterface
        public String getMusicCurrentUri() {
            return MusicPlaybackService.currentUri();
        }

        @JavascriptInterface
        public void setMusicMode(boolean shuffle, String repeat) {
            musicShuffleMode = shuffle;
            musicRepeatMode = ("all".equals(repeat) || "one".equals(repeat)) ? repeat : "off";
            MusicPlaybackService.persistMode(MainActivity.this, musicShuffleMode, musicRepeatMode);
            if (MusicPlaybackService.isRunning()) {
                sendMusicService(musicServiceIntent(MusicPlaybackService.ACTION_MODE)
                        .putExtra("shuffle", musicShuffleMode)
                        .putExtra("repeat", musicRepeatMode), false);
            }
        }

        @JavascriptInterface
        public void setMusicAppearance(String colorHex, boolean dark) {
            if (colorHex != null && colorHex.matches("^#[0-9a-fA-F]{6}$")) musicAccentColor = colorHex;
            musicAppearanceDark = dark;
            MusicPlaybackService.persistAppearance(MainActivity.this, musicAccentColor, musicAppearanceDark);
            if (MusicPlaybackService.isRunning()) {
                sendMusicService(musicServiceIntent(MusicPlaybackService.ACTION_APPEARANCE)
                        .putExtra("color", musicAccentColor)
                        .putExtra("dark", musicAppearanceDark), false);
            }
        }

        @JavascriptInterface
        public void chooseBlogMedia(String kind,String token){
            runOnUiThread(()->{try{
                if(!("audio".equals(kind)||"video".equals(kind)))throw new Exception("첨부 형식 오류");
                blogMediaKind=kind;blogMediaToken=token;Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType(kind+"/*");i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);startActivityForResult(i,REQ_BLOG_MEDIA);
            }catch(Exception e){blogMediaFailed(token,"파일 선택을 열 수 없습니다.");}});
        }
        @JavascriptInterface
        public void importBlogMusic(String id,String token){
            try{Uri uri=android.content.ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,Long.parseLong(id));importBlogMediaAsync(uri,"audio",token);}catch(Exception e){blogMediaFailed(token,"음악을 찾을 수 없습니다.");}
        }
        @JavascriptInterface
        public String getBlogVideoUrl(String id,String mime){
            File f=projectMusicFile(id);if(f==null||!f.isFile())return "";
            try{synchronized(MainActivity.this){if(isDestroyed())return "";if(blogVideoServer==null)blogVideoServer=new BlogVideoServer();return blogVideoServer.url(f,mime);}}catch(Exception e){return "";}
        }
        @JavascriptInterface
        public void openBlogVideo(String id,String title){
            File f=projectMusicFile(id);if(f==null||!f.isFile())return;
            runOnUiThread(()->{if(MusicPlaybackService.isRunning())sendMusicService(musicServiceIntent(MusicPlaybackService.ACTION_PAUSE),false);Intent i=new Intent(MainActivity.this,VideoPlayerActivity.class);i.putExtra("blog_video_id",id);i.putExtra("blog_video_title",title);startActivity(i);});
        }
        @JavascriptInterface
        public String importProjectMusic(String uriText) {
            try { return importProjectMusicUri(Uri.parse(uriText)).toString(); } catch (Exception e) { return ""; }
        }

        @JavascriptInterface
        public String importProjectMusicById(String idText) {
            try {
                long id = Long.parseLong(idText == null ? "" : idText.trim());
                Uri uri = android.content.ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, id);
                return importProjectMusicUri(uri).toString();
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public void chooseProjectMusicFile() {
            runOnUiThread(() -> {
                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT); i.addCategory(Intent.CATEGORY_OPENABLE); i.setType("audio/*");
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION); startActivityForResult(i, REQ_PROJECT_MUSIC);
            });
        }

        @JavascriptInterface
        public String getProjectMusicStatus(String metaJson) {
            try { JSONObject m=new JSONObject(metaJson); JSONObject o=new JSONObject(); boolean original=uriReadable(m.optString("sourceUri","")); File f=projectMusicFile(m.optString("internalMusicId","")); boolean internal=f!=null&&f.exists(); o.put("original",original);o.put("internal",internal);o.put("usingInternal",!original&&internal); return o.toString(); } catch(Exception e){return "{\"original\":false,\"internal\":false,\"usingInternal\":false}";}
        }

        @JavascriptInterface
        public void playProjectMusic(String metaJson) {
            try { JSONObject m=new JSONObject(metaJson); String uri=resolveProjectMusicUri(m); if(uri.isEmpty())return; JSONArray arr=new JSONArray(); JSONObject t=new JSONObject(); t.put("uri",uri); t.put("title",m.optString("title",m.optString("name","프로젝트 음악"))); t.put("artist",m.optString("artist","")); t.put("duration",Math.max(0,m.optLong("duration",0))); arr.put(t); Intent i=musicServiceIntent(MusicPlaybackService.ACTION_PLAY_URI).putExtra("uri",uri).putExtra("playlist",arr.toString()).putExtra("shuffle",false).putExtra("repeat","off").putExtra("color",musicAccentColor).putExtra("dark",musicAppearanceDark); sendMusicService(i,true); } catch(Exception ignored){}
        }

        @JavascriptInterface
        public boolean isProjectMusicPlaying(String metaJson) {
            try { JSONObject m=new JSONObject(metaJson); String uri=resolveProjectMusicUri(m); return !uri.isEmpty() && uri.equals(MusicPlaybackService.currentUri()) && MusicPlaybackService.isPlayingNow(); } catch(Exception e){return false;}
        }

        @JavascriptInterface
        public void exportProjectMusic(String internalId, String fileName, String mime) {
            File src=projectMusicFile(internalId); if(src==null||!src.isFile()){runOnUiThread(()->android.widget.Toast.makeText(MainActivity.this,"음악 보관본이 없습니다.",android.widget.Toast.LENGTH_LONG).show());return;}
            runOnUiThread(() -> {
                try { File tmp=File.createTempFile("project_music_export_", ".bin", getCacheDir()); try(InputStream in=new FileInputStream(src);OutputStream out=new FileOutputStream(tmp)){byte[] b=new byte[256*1024];int n;while((n=in.read(b))>=0)out.write(b,0,n);} pendingSaveFile=tmp;pendingProjectMusicExportId=internalId;pendingSaveName=(fileName==null||fileName.trim().isEmpty())?"music":fileName;pendingSaveMime=(mime==null||mime.isEmpty())?"audio/*":mime; Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);intent.addCategory(Intent.CATEGORY_OPENABLE);intent.setType(pendingSaveMime);intent.putExtra(Intent.EXTRA_TITLE,pendingSaveName);intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);startActivityForResult(intent,REQ_SAVE); } catch(Exception ignored){pendingProjectMusicExportId="";if(pendingSaveFile!=null){pendingSaveFile.delete();pendingSaveFile=null;}android.widget.Toast.makeText(MainActivity.this,"음악 저장을 시작하지 못했습니다.",android.widget.Toast.LENGTH_LONG).show();}
            });
        }

        @JavascriptInterface
        public void deleteInternalProjectMusic(String internalId) { File f=projectMusicFile(internalId); if(f!=null&&f.exists())try{f.delete();}catch(Exception ignored){} }

        @JavascriptInterface
        public boolean hasInternalProjectMusic(String internalId) { File f=projectMusicFile(internalId); return f!=null&&f.exists(); }

        @JavascriptInterface
        public boolean commitRestoredInternalMusic() { return commitRestoredProjectMusicFiles(); }

        @JavascriptInterface
        public void discardRestoredInternalMusic() { discardStagedProjectMusicFiles(); }

        @JavascriptInterface
        public boolean beginZipBackup(String json) {
            lastBackupStartError = "";
            try {
                if (activeZipOut != null) { lastBackupStartError = "다른 ZIP 백업 작업이 진행 중입니다."; return false; }
                if (activeZipTemp != null) { try { activeZipTemp.delete(); } catch (Exception ignored) { } }
                activeProjectMusicBackupIds.clear();
                JSONObject parsed=new JSONObject(json==null?"{}":json);collectInternalMusicIds(parsed,activeProjectMusicBackupIds);
                // v3.0.3: 백업 대상 블로그 미디어·기기 음악·영상이 하나라도 사라졌으면 백업을 시작하지 않는다.
                Set<String> required=new HashSet<>();collectBlogMediaIds(parsed,required);
                for(String id:required){File f=projectMusicFile(id);if(f==null||!f.isFile()){ lastBackupStartError="백업에 필요한 기기 음악·동영상 파일을 찾을 수 없습니다. 기존 정상 백업은 그대로 유지했습니다."; return false; }}
                for (String id : activeProjectMusicBackupIds) {
                    File f = projectMusicFile(id);
                    if (f == null || !f.isFile()) { lastBackupStartError = "백업에 필요한 기기 음악·동영상 파일을 찾을 수 없습니다. 기존 정상 백업은 그대로 유지했습니다."; return false; }
                }
                File cacheDir = getCacheDir();
                if (cacheDir != null && cacheDir.getUsableSpace() < 16L * 1024 * 1024) { lastBackupStartError = "저장 공간이 부족해 백업 파일을 만들 수 없습니다. 기존 정상 백업은 그대로 유지했습니다."; return false; }
                activeZipTemp = File.createTempFile("storyhand_backup_", ".zip", getCacheDir());
                activeZipOut = new ZipOutputStream(new FileOutputStream(activeZipTemp));
                ZipEntry meta = new ZipEntry("backup.json");
                activeZipOut.putNextEntry(meta);
                activeZipOut.write((json == null ? "{}" : json).getBytes(StandardCharsets.UTF_8));
                activeZipOut.closeEntry();
                return true;
            } catch (Exception e) {
                lastBackupStartError = "ZIP 백업을 시작하지 못했습니다: " + (e.getMessage() == null ? "알 수 없는 오류" : e.getMessage());
                return false;
            }
        }

        @JavascriptInterface
        public boolean addZipDataUrl(String id, String dataUrl) {
            if (activeZipOut == null || dataUrl == null || id == null) return false;
            try {
                int comma = dataUrl.indexOf(',');
                if (comma < 0) return false;
                String meta = dataUrl.substring(0, comma);
                String payload = dataUrl.substring(comma + 1);
                String mime = "application/octet-stream";
                if (meta.startsWith("data:")) {
                    int semi = meta.indexOf(';');
                    mime = meta.substring(5, semi > 5 ? semi : meta.length());
                }
                byte[] bytes = meta.contains(";base64")
                        ? Base64.decode(payload, Base64.DEFAULT)
                        : Uri.decode(payload).getBytes(StandardCharsets.UTF_8);
                ZipEntry entry = new ZipEntry("media/" + Uri.encode(id));
                entry.setComment(id + "\n" + mime);
                activeZipOut.putNextEntry(entry);
                activeZipOut.write(bytes);
                activeZipOut.closeEntry();
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        /* v3.2.0: 대용량 첨부 스트리밍 — JS가 base64를 잘라 보내면 조각을 바로 ZIP 스트림에 기록한다(전체 byte[] 를 메모리에 올리지 않음). */
        @JavascriptInterface
        public boolean addZipDataUrlChunk(String id, String mime, String b64Chunk, boolean first, boolean last) {
            if (activeZipOut == null || id == null) return false;
            try {
                if (first) {
                    String m = (mime == null || mime.trim().isEmpty()) ? "application/octet-stream" : mime.trim();
                    ZipEntry entry = new ZipEntry("media/" + Uri.encode(id));
                    entry.setComment(id + "\n" + m);
                    activeZipOut.putNextEntry(entry);
                }
                if (b64Chunk != null && !b64Chunk.isEmpty()) {
                    byte[] bytes = Base64.decode(b64Chunk, Base64.DEFAULT);
                    activeZipOut.write(bytes);
                }
                if (last) activeZipOut.closeEntry();
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean finishZipBackup(String fileName) {
            lastBackupStartError = "";
            if (activeZipOut == null || activeZipTemp == null) { lastBackupStartError = "ZIP 백업이 시작되지 않았습니다."; return false; }
            try {
                addProjectMusicFilesToActiveZip();
                activeZipOut.finish();
                activeZipOut.close();
                activeZipOut = null;

                // v3.0.3: 새 ZIP 전체를 스트리밍 검증(JSON·형식/범위·매니페스트↔첨부·전체 CRC·중복/잘못된 항목)한 뒤에만 저장 단계로 넘긴다.
                boolean blogArchive = fileName != null && (fileName.startsWith("블로그백업") || (fileName.startsWith(SAFETY_BACKUP_PREFIX) && fileName.contains("블로그")));
                verifyZipFileDeep(activeZipTemp, Boolean.valueOf(blogArchive));

                pendingSaveFile = activeZipTemp;
                activeZipTemp = null;
                pendingSaveName = (fileName == null || fileName.trim().isEmpty()) ? "Suni_Backup.zip" : fileName;
                pendingSaveMime = "application/zip";

                Uri treeUri = getBackupTreeUri();
                if (treeUri == null) {
                    evalJs("window.backupFolderPickRequested&&window.backupFolderPickRequested()");
                    launchBackupFolderPicker(false);
                } else {
                    new Thread(() -> savePendingZipToBackupFolder(treeUri)).start();
                }
                return true;
            } catch (Exception e) {
                lastBackupStartError = "백업 파일 검증·마무리 실패: " + (e.getMessage() == null ? "알 수 없는 오류" : e.getMessage());
                try { if (activeZipTemp != null) activeZipTemp.delete(); } catch (Exception ignored) { }
                activeZipTemp = null;
                activeZipOut = null;
                return false;
            }
        }

        @JavascriptInterface
        public String getLastBackupStartError() { return lastBackupStartError == null ? "" : lastBackupStartError; }

        @JavascriptInterface
        public void abortZipBackup() {
            try { if (activeZipOut != null) activeZipOut.close(); } catch (Exception ignored) { }
            activeZipOut = null;
            if (activeZipTemp != null) { try { activeZipTemp.delete(); } catch (Exception ignored) { } activeZipTemp = null; }
            activeProjectMusicBackupIds.clear();
        }

        @JavascriptInterface
        public boolean hasBackupFolder() {
            return getBackupTreeUri() != null;
        }

        @JavascriptInterface
        public String getBackupFolderName() {
            Uri uri = getBackupTreeUri();
            if (uri == null) return "";
            try {
                String rootId = backupRootDocId(uri);
                String name = queryDisplayName(DocumentsContract.buildDocumentUriUsingTree(uri, rootId));
                if (name == null || name.trim().isEmpty()) name = lastPathNameOfDocId(rootId);
                return (name == null || name.trim().isEmpty()) ? "창작소" : name.trim();
            } catch (Exception e) { return "창작소"; }
        }

        @JavascriptInterface
        public String getBackupFolderPath() {
            Uri uri = getBackupTreeUri();
            if (uri == null) return "";
            try { return friendlyFolderPath(backupRootDocId(uri)); } catch (Exception e) { return ""; }
        }

        @JavascriptInterface
        public String listBackupFiles(String type) {
            JSONArray out = new JSONArray();
            Uri tree = getBackupTreeUri();
            if (tree == null) return out.toString();
            try {
                // v3.0.3: 백업 폴더에 접근할 때 잔존 .pending/.prev 임시 백업을 먼저 확인·복구한다. (임시 파일이 없으면 바로 반환)
                recoverInterruptedBackupsInternal();
                String dirId = ensureBackupSubfolderDocId(tree, "blog".equals(type) ? "블로그 백업" : "전체 백업");
                Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, dirId);
                try (Cursor c = getContentResolver().query(children,
                        new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                                DocumentsContract.Document.COLUMN_LAST_MODIFIED, DocumentsContract.Document.COLUMN_SIZE},
                        null, null, null)) {
                    if (c != null) {
                        int nameIdx = c.getColumnIndex(DocumentsContract.Document.COLUMN_DISPLAY_NAME);
                        int modIdx = c.getColumnIndex(DocumentsContract.Document.COLUMN_LAST_MODIFIED);
                        int sizeIdx = c.getColumnIndex(DocumentsContract.Document.COLUMN_SIZE);
                        while (c.moveToNext()) {
                            String name = nameIdx >= 0 && !c.isNull(nameIdx) ? c.getString(nameIdx) : null;
                            if (name == null || name.startsWith(".")) continue;
                            // v2.9.2: .tmp 임시 파일(저장 중/이전 백업 .prev)은 복원 목록에 절대 노출하지 않는다.
                            String lowerName = name.toLowerCase(java.util.Locale.ROOT);
                            if (lowerName.endsWith(".tmp") || !lowerName.endsWith(".zip")) continue;
                            try {
                                JSONObject o = new JSONObject();
                                o.put("name", name);
                                o.put("modified", modIdx >= 0 && !c.isNull(modIdx) ? c.getLong(modIdx) : 0);
                                o.put("size", sizeIdx >= 0 && !c.isNull(sizeIdx) ? c.getLong(sizeIdx) : 0);
                                out.put(o);
                            } catch (Exception ignored) { }
                        }
                    }
                }
            } catch (Exception ignored) { }
            return out.toString();
        }

        @JavascriptInterface
        public void restoreBackupFile(String type, String name) {
            final boolean blog = "blog".equals(type);
            final String failScript = blog ? "window.studioBlogRestoreFail&&window.studioBlogRestoreFail(" : "window.zipRestoreFail&&window.zipRestoreFail(";
            try {
                // v3.0.3: 복원 전에 중단된 백업 작업의 잔존 임시 파일이 있으면 먼저 복구한다.
                recoverInterruptedBackupsInternal();
                Uri tree = getBackupTreeUri();
                if (tree == null || name == null || name.trim().isEmpty()) throw new Exception("복원할 백업 파일을 찾지 못했습니다.");
                String dirId = ensureBackupSubfolderDocId(tree, blog ? "블로그 백업" : "전체 백업");
                String docId = findChildDocId(tree, dirId, name);
                if (docId == null) throw new Exception("백업 파일을 찾을 수 없습니다: " + name);
                final Uri uri = DocumentsContract.buildDocumentUriUsingTree(tree, docId);
                restoreStandaloneBlog = blog;
                new Thread(() -> prepareZipRestore(uri, blog)).start();
            } catch (Exception e) {
                String msg = e.getMessage() == null ? "복원할 백업 파일을 열 수 없습니다." : e.getMessage();
                evalJs(failScript + JSONObject.quote(msg) + ")");
            }
        }

        @JavascriptInterface
        public void chooseBackupFolder() {
            launchBackupFolderPicker(true);
        }

        @JavascriptInterface
        public void chooseZipBackup() {
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/zip");
                startActivityForResult(intent, REQ_ZIP_IMPORT);
            });
        }

        @JavascriptInterface
        public void chooseBlogZipBackup() {
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/zip");
                startActivityForResult(intent, REQ_BLOG_ZIP_IMPORT);
            });
        }

        @JavascriptInterface
        public void chooseStudioBlogZipBackup() {
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/zip");
                startActivityForResult(intent, REQ_STUDIO_BLOG_ZIP_IMPORT);
            });
        }

        @JavascriptInterface
        public void abortBlogZipRestore() { if (restoreBlogZip) {closeRestoreZip();discardStagedProjectMusicFiles();} }

        @JavascriptInterface
        public void abortBlogZipBackup() {
            try { if (activeZipOut != null) activeZipOut.close(); } catch (Exception ignored) { }
            activeZipOut = null;
            if (activeZipTemp != null) { try { activeZipTemp.delete(); } catch (Exception ignored) { } activeZipTemp = null; }
        }

        @JavascriptInterface
        public void zipRestoreEntryAck() {
            sendNextRestoreEntry();
        }

        // v3.0.3: JS 가 복원 대상 검증 → 복원 전 안전 백업을 마친 뒤 호출한다.
        @JavascriptInterface
        public void proceedZipRestore() {
            if (!restoreVerifiedPending || restoreZipTemp == null || !restoreZipTemp.isFile()) {
                restoreVerifiedPending = false;
                zipRestoreBusy = false;
                final String msg = "복원 파일 검증 상태가 아닙니다. 다시 선택해 주세요.";
                evalJs("window." + restoreCallback("Fail") + "&&window." + restoreCallback("Fail") + "(" + JSONObject.quote(msg) + ")");
                return;
            }
            new Thread(() -> proceedZipRestoreInternal()).start();
        }

        // 복원 중단(안전 백업 실패 등) — 임시 ZIP 정리, 복원 락 해지
        @JavascriptInterface
        public void abortPickedRestore() {
            restoreVerifiedPending = false;
            try { discardStagedProjectMusicFiles(); } catch (Exception ignored) { }
            closeRestoreZip();
            zipRestoreBusy = false;
        }

        // 복원 완료·실패 처리(저장 확인·롤백 포함)가 끝났을 때 JS 가 호출
        @JavascriptInterface
        public void endZipRestore() {
            restoreVerifiedPending = false;
            try { discardStagedProjectMusicFiles(); } catch (Exception ignored) { }
            closeRestoreZip();
            zipRestoreBusy = false;
        }

        // 앱 시작·백업 폴더 접근 시 잔존 .pending/.prev 임시 백업 확인·복구
        @JavascriptInterface
        public String recoverInterruptedBackups() {
            try { return recoverInterruptedBackupsInternal(); } catch (Exception e) { return "{}"; }
        }

        // 복원 성공 + 내부 저장 확인 뒤에만 JS 가 호출 — 오래된 복원 전 안전 백업 정리
        @JavascriptInterface
        public String pruneSafetyBackups(String type, int maxKeep) {
            try { return pruneSafetyBackupsInternal(type, maxKeep); } catch (Exception e) { return "{}"; }
        }
        @JavascriptInterface
        public String pruneSafetyBackupsNamed(String type, String namesJson) {
            try { return pruneSafetyBackupsNamedInternal(type, namesJson); } catch (Exception e) { return "{}"; }
        }
        @JavascriptInterface
        public void openExternal(String url) {
            if (url == null || url.trim().isEmpty()) return;
            try {
                Uri uri = Uri.parse(url.trim());
                String scheme = uri.getScheme();
                if (!("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme))) return;
                runOnUiThread(() -> {
                    try {
                        Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                        startActivity(intent);
                    } catch (Exception ignored) { }
                });
            } catch (Exception ignored) { }
        }


        // Save project image files directly to the gallery (MediaStore on Android 10+).
        @JavascriptInterface
        public boolean saveImageToGallery(String fileName, String dataUrl) {
            if (dataUrl == null) return false;
            int comma = dataUrl.indexOf(',');
            if (comma < 0) return false;
            String meta = dataUrl.substring(0, comma);
            String payload = dataUrl.substring(comma + 1);
            String mime = "image/png";
            if (meta.startsWith("data:")) {
                int semi = meta.indexOf(';');
                String m = meta.substring(5, semi > 5 ? semi : meta.length()).toLowerCase(java.util.Locale.ROOT);
                if (!m.isEmpty()) mime = m;
            }
            if (!mime.startsWith("image/")) return false;
            String ext = mime.contains("jpeg") || mime.contains("jpg") ? ".jpg"
                    : mime.contains("webp") ? ".webp"
                    : mime.contains("gif") ? ".gif" : ".png";
            String name = (fileName == null || fileName.trim().isEmpty() ? "image" : fileName.trim())
                    .replaceAll("[\\\\/:*?\"<>|]", "_");
            if (!name.toLowerCase(java.util.Locale.ROOT).matches(".*\\.(png|jpe?g|webp|gif|bmp)$")) name += ext;
            Uri uri = null;
            try {
                byte[] bytes = Base64.decode(payload, Base64.DEFAULT);
                if (android.os.Build.VERSION.SDK_INT >= 29) {
                    android.content.ContentValues values = new android.content.ContentValues();
                    values.put(MediaStore.Images.Media.DISPLAY_NAME, name);
                    values.put(MediaStore.Images.Media.MIME_TYPE, mime);
                    values.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/CreativeStudio");
                    values.put(MediaStore.Images.Media.IS_PENDING, 1);
                    uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                    if (uri == null) return false;
                    try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                        if (out == null) throw new java.io.IOException("Gallery output stream unavailable");
                        out.write(bytes);
                    }
                    values.clear();
                    values.put(MediaStore.Images.Media.IS_PENDING, 0);
                    getContentResolver().update(uri, values, null, null);
                } else {
                    File dir = new File(getExternalFilesDir(android.os.Environment.DIRECTORY_PICTURES), "CreativeStudio");
                    if (!dir.exists() && !dir.mkdirs()) return false;
                    File file = new File(dir, name);
                    try (OutputStream out = new FileOutputStream(file)) { out.write(bytes); }
                    android.media.MediaScannerConnection.scanFile(MainActivity.this, new String[]{file.getAbsolutePath()}, new String[]{mime}, null);
                }
                return true;
            } catch (Exception e) {
                if (uri != null) try { getContentResolver().delete(uri, null, null); } catch (Exception ignored) { }
                android.util.Log.e("CreativeStudio", "Image gallery save failed", e);
                return false;
            }
        }

        // Save chat capture PNGs directly to the gallery, without launching a file picker per page.
        @JavascriptInterface
        public boolean saveChatCapturePng(String fileName, String dataUrl) {
            if (dataUrl == null || !dataUrl.startsWith("data:image/png;base64,")) return false;
            Uri uri = null;
            try {
                byte[] bytes = Base64.decode(dataUrl.substring("data:image/png;base64,".length()), Base64.DEFAULT);
                String name = (fileName == null ? "chat.png" : fileName).replaceAll("[\\\\/:*?\"<>|]", "_");
                if (!name.endsWith(".png")) name += ".png";
                if (android.os.Build.VERSION.SDK_INT >= 29) {
                    android.content.ContentValues values = new android.content.ContentValues();
                    values.put(MediaStore.Images.Media.DISPLAY_NAME, name);
                    values.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                    values.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/CreativeStudio");
                    values.put(MediaStore.Images.Media.IS_PENDING, 1);
                    uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                    if (uri == null) return false;
                    try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                        if (out == null) throw new java.io.IOException("Gallery output stream unavailable");
                        out.write(bytes);
                    }
                    values.clear();
                    values.put(MediaStore.Images.Media.IS_PENDING, 0);
                    getContentResolver().update(uri, values, null, null);
                } else {
                    File dir = new File(getExternalFilesDir(android.os.Environment.DIRECTORY_PICTURES), "CreativeStudio");
                    if (!dir.exists() && !dir.mkdirs()) return false;
                    File file = new File(dir, name);
                    try (OutputStream out = new FileOutputStream(file)) { out.write(bytes); }
                    android.media.MediaScannerConnection.scanFile(MainActivity.this, new String[]{file.getAbsolutePath()}, new String[]{"image/png"}, null);
                }
                return true;
            } catch (Exception e) {
                if (uri != null) try { getContentResolver().delete(uri, null, null); } catch (Exception ignored) { }
                android.util.Log.e("CreativeStudio", "Chat capture gallery save failed", e);
                return false;
            }
        }

        @JavascriptInterface
        public void saveDataUrl(String fileName, String dataUrl) {
            if (dataUrl == null) return;
            int comma = dataUrl.indexOf(',');
            if (comma < 0) return;
            String meta = dataUrl.substring(0, comma);
            String payload = dataUrl.substring(comma + 1);
            String mime = "application/octet-stream";
            if (meta.startsWith("data:")) {
                int semi = meta.indexOf(';');
                mime = meta.substring(5, semi > 5 ? semi : meta.length());
            }
            try {
                byte[] bytes;
                if (meta.contains(";base64")) {
                    bytes = Base64.decode(payload, Base64.DEFAULT);
                } else {
                    bytes = Uri.decode(payload).getBytes(StandardCharsets.UTF_8);
                }
                final String m = mime;
                runOnUiThread(() -> saveBytes(fileName, m, bytes));
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public void saveText(String fileName, String mime, String text) {
            byte[] bytes = (text == null ? "" : text).getBytes(StandardCharsets.UTF_8);
            runOnUiThread(() -> saveBytes(fileName, mime, bytes));
        }

        @JavascriptInterface
        public void beginPrintHtml(String title) {
            synchronized (printHtmlLock) {
                pendingPrintTitle = title == null ? "" : title;
                pendingPrintHtml = new StringBuilder();
            }
        }

        @JavascriptInterface
        public void appendPrintHtmlChunk(String chunk) {
            if (chunk == null) return;
            synchronized (printHtmlLock) {
                if (pendingPrintHtml == null) pendingPrintHtml = new StringBuilder();
                if (pendingPrintHtml.length() + chunk.length() > 24_000_000) {
                    pendingPrintHtml = null;
                    android.util.Log.e("CreativePDF", "PDF HTML exceeds bridge size limit");
                    return;
                }
                pendingPrintHtml.append(chunk);
            }
        }

        @JavascriptInterface
        public void finishPrintHtml() {
            final String title;
            final String html;
            synchronized (printHtmlLock) {
                title = pendingPrintTitle;
                html = pendingPrintHtml == null ? "" : pendingPrintHtml.toString();
                pendingPrintTitle = "";
                pendingPrintHtml = null;
            }
            printHtml(title, html);
        }

        @JavascriptInterface
        public void printHtml(String title, String html) {
            if (html == null || html.trim().isEmpty()) {
                runOnUiThread(() -> android.widget.Toast.makeText(MainActivity.this,
                        "PDF 내용이 비어 있습니다.", android.widget.Toast.LENGTH_LONG).show());
                return;
            }
            runOnUiThread(() -> {
                if (activePdfWebView != null) {
                    android.widget.Toast.makeText(MainActivity.this, "이전 PDF 인쇄 화면을 먼저 닫아 주세요.", android.widget.Toast.LENGTH_LONG).show();
                    return;
                }
                final WebView printView = new WebView(MainActivity.this);
                activePdfWebView = printView;
                printView.setBackgroundColor(Color.WHITE);
                printView.setAlpha(0.01f);
                printView.setClickable(false);
                printView.setFocusable(false);
                printView.getSettings().setJavaScriptEnabled(true);
                final FrameLayout root = (FrameLayout) getWindow().getDecorView().findViewById(android.R.id.content);
                root.addView(printView, new FrameLayout.LayoutParams(
                        getResources().getDisplayMetrics().widthPixels,
                        getResources().getDisplayMetrics().heightPixels));
                printView.setWebViewClient(new WebViewClient() {
                    private boolean started = false;
                    private int attempts = 0;
                    private void fail(String reason) {
                        android.util.Log.e("CreativePDF", reason);
                        android.widget.Toast.makeText(MainActivity.this, reason,
                                android.widget.Toast.LENGTH_LONG).show();
                        root.removeView(printView);
                        if (activePdfWebView == printView) activePdfWebView = null;
                        printView.destroy();
                    }
                    private void awaitContent(WebView view) {
                        if (started) return;
                        view.evaluateJavascript("(function(){var b=document.body;if(!b||!b.innerText.trim())return 'empty';var a=[].slice.call(document.images);return a.every(function(i){return i.complete})?'ready':'loading';})()", state -> {
                            if (started) return;
                            if ("\"ready\"".equals(state)) {
                                started = true;
                                // Allow a layout pass after images finish loading.
                                new Handler(Looper.getMainLooper()).postDelayed(() -> {
                                    try {
                                        String job = (title == null || title.isEmpty()) ? "창작소 PDF" : title;
                                        PrintManager manager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                                        android.print.PrintDocumentAdapter delegate = view.createPrintDocumentAdapter(job);
                                        manager.print(job, new android.print.PrintDocumentAdapter() {
                                            @Override public void onLayout(android.print.PrintAttributes oldAttrs, android.print.PrintAttributes newAttrs,
                                                    android.os.CancellationSignal signal, LayoutResultCallback callback, android.os.Bundle extras) {
                                                delegate.onLayout(oldAttrs, newAttrs, signal, callback, extras);
                                            }
                                            @Override public void onWrite(android.print.PageRange[] pages, android.os.ParcelFileDescriptor destination,
                                                    android.os.CancellationSignal signal, WriteResultCallback callback) {
                                                delegate.onWrite(pages, destination, signal, callback);
                                            }
                                            @Override public void onFinish() {
                                                delegate.onFinish();
                                                root.removeView(printView);
                                                if (activePdfWebView == printView) activePdfWebView = null;
                                                printView.destroy();
                                            }
                                        }, null);
                                    } catch (Exception e) { fail("PDF 인쇄 화면을 열지 못했습니다."); }
                                }, 350);
                            } else if (++attempts >= 40) {
                                fail("PDF 내용 또는 이미지 로딩에 실패했습니다.");
                            } else {
                                new Handler(Looper.getMainLooper()).postDelayed(() -> awaitContent(view), 250);
                            }
                        });
                    }
                    @Override public void onPageFinished(WebView view, String url) {
                        awaitContent(view);
                    }
                    @Override public void onReceivedError(WebView view, android.webkit.WebResourceRequest request,
                            android.webkit.WebResourceError error) {
                        if (request.isForMainFrame() && !started) { started = true; fail("PDF 문서를 불러오지 못했습니다."); }
                    }
                });
                printView.loadDataWithBaseURL("https://appassets.androidplatform.net/", html,
                        "text/html", "UTF-8", null);
            });
        }

        @JavascriptInterface
        public int getPdfPageCount(String dataUrl) {
            if (dataUrl == null) return 0;
            int comma = dataUrl.indexOf(',');
            if (comma < 0) return 0;
            File temp = null;
            ParcelFileDescriptor pfd = null;
            PdfRenderer renderer = null;
            try {
                String meta = dataUrl.substring(0, comma);
                String payload = dataUrl.substring(comma + 1);
                byte[] bytes = meta.contains(";base64")
                        ? Base64.decode(payload, Base64.DEFAULT)
                        : Uri.decode(payload).getBytes(StandardCharsets.ISO_8859_1);
                temp = File.createTempFile("creative_studio_count_", ".pdf", getCacheDir());
                try (FileOutputStream out = new FileOutputStream(temp)) { out.write(bytes); }
                pfd = ParcelFileDescriptor.open(temp, ParcelFileDescriptor.MODE_READ_ONLY);
                renderer = new PdfRenderer(pfd);
                return renderer.getPageCount();
            } catch (Exception ignored) {
                return 0;
            } finally {
                try { if (renderer != null) renderer.close(); } catch (Exception ignored) { }
                try { if (pfd != null) pfd.close(); } catch (Exception ignored) { }
                try { if (temp != null) temp.delete(); } catch (Exception ignored) { }
            }
        }

        @JavascriptInterface
        public String renderPdfPage(String dataUrl, int pageIndex) {
            if (dataUrl == null) return "";
            int comma = dataUrl.indexOf(',');
            if (comma < 0) return "";
            File temp = null;
            ParcelFileDescriptor pfd = null;
            PdfRenderer renderer = null;
            PdfRenderer.Page page = null;
            try {
                String meta = dataUrl.substring(0, comma);
                String payload = dataUrl.substring(comma + 1);
                byte[] bytes = meta.contains(";base64")
                        ? Base64.decode(payload, Base64.DEFAULT)
                        : Uri.decode(payload).getBytes(StandardCharsets.ISO_8859_1);
                temp = File.createTempFile("creative_studio_page_", ".pdf", getCacheDir());
                try (FileOutputStream out = new FileOutputStream(temp)) { out.write(bytes); }
                pfd = ParcelFileDescriptor.open(temp, ParcelFileDescriptor.MODE_READ_ONLY);
                renderer = new PdfRenderer(pfd);
                if (pageIndex < 0 || pageIndex >= renderer.getPageCount()) return "";
                page = renderer.openPage(pageIndex);
                int maxWidth = 760;
                float scale = Math.min(1.6f, maxWidth / (float)Math.max(1, page.getWidth()));
                int width = Math.max(1, Math.round(page.getWidth() * scale));
                int height = Math.max(1, Math.round(page.getHeight() * scale));
                Bitmap bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
                bitmap.eraseColor(Color.WHITE);
                page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
                ByteArrayOutputStream png = new ByteArrayOutputStream();
                bitmap.compress(Bitmap.CompressFormat.PNG, 88, png);
                bitmap.recycle();
                return "data:image/png;base64," + Base64.encodeToString(png.toByteArray(), Base64.NO_WRAP);
            } catch (Exception ignored) {
                return "";
            } finally {
                try { if (page != null) page.close(); } catch (Exception ignored) { }
                try { if (renderer != null) renderer.close(); } catch (Exception ignored) { }
                try { if (pfd != null) pfd.close(); } catch (Exception ignored) { }
                try { if (temp != null) temp.delete(); } catch (Exception ignored) { }
            }
        }

        @JavascriptInterface
        public String renderPdfPreview(String dataUrl) {
            if (dataUrl == null) return "";
            int comma = dataUrl.indexOf(',');
            if (comma < 0) return "";
            File temp = null;
            ParcelFileDescriptor pfd = null;
            PdfRenderer renderer = null;
            PdfRenderer.Page page = null;
            try {
                String meta = dataUrl.substring(0, comma);
                String payload = dataUrl.substring(comma + 1);
                byte[] bytes = meta.contains(";base64")
                        ? Base64.decode(payload, Base64.DEFAULT)
                        : Uri.decode(payload).getBytes(StandardCharsets.ISO_8859_1);
                temp = File.createTempFile("creative_studio_preview_", ".pdf", getCacheDir());
                try (FileOutputStream out = new FileOutputStream(temp)) {
                    out.write(bytes);
                }
                pfd = ParcelFileDescriptor.open(temp, ParcelFileDescriptor.MODE_READ_ONLY);
                renderer = new PdfRenderer(pfd);
                if (renderer.getPageCount() < 1) return "";
                page = renderer.openPage(0);
                int maxWidth = 1000;
                float scale = Math.min(2.0f, maxWidth / (float)Math.max(1, page.getWidth()));
                int width = Math.max(1, Math.round(page.getWidth() * scale));
                int height = Math.max(1, Math.round(page.getHeight() * scale));
                Bitmap bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
                bitmap.eraseColor(Color.WHITE);
                page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
                ByteArrayOutputStream png = new ByteArrayOutputStream();
                bitmap.compress(Bitmap.CompressFormat.PNG, 92, png);
                bitmap.recycle();
                return "data:image/png;base64," + Base64.encodeToString(png.toByteArray(), Base64.NO_WRAP);
            } catch (Exception ignored) {
                return "";
            } finally {
                try { if (page != null) page.close(); } catch (Exception ignored) { }
                try { if (renderer != null) renderer.close(); } catch (Exception ignored) { }
                try { if (pfd != null) pfd.close(); } catch (Exception ignored) { }
                try { if (temp != null) temp.delete(); } catch (Exception ignored) { }
            }
        }

        @JavascriptInterface
        public void setSystemBars(boolean darkMode) {
            appDarkMode = darkMode;
            getSharedPreferences("creative_studio_prefs", MODE_PRIVATE)
                    .edit().putBoolean("dark_mode", darkMode).apply();
            runOnUiThread(() -> {
                int color = Color.parseColor(darkMode ? "#17171B" : "#E8E5EC");
                if (webView != null) {
                    int pageColor = Color.parseColor(darkMode ? "#151519" : "#E8E5EC");
                    webView.setBackgroundColor(pageColor);
                    if (webView.getParent() instanceof View) ((View) webView.getParent()).setBackgroundColor(pageColor);
                    getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(pageColor));
                }
                getWindow().setStatusBarColor(color);
                getWindow().setNavigationBarColor(color);
                int flags = getWindow().getDecorView().getSystemUiVisibility();
                if (darkMode) {
                    flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                    if (android.os.Build.VERSION.SDK_INT >= 26) flags &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                } else {
                    flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                    if (android.os.Build.VERSION.SDK_INT >= 26) flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                }
                getWindow().getDecorView().setSystemUiVisibility(flags);
            });
        }
    }
}
