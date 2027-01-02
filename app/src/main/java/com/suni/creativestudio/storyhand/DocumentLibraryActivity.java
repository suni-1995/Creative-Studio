package com.suni.creativestudio.storyhand;

import android.app.*;
import android.os.*;
import android.util.*;
import android.content.*;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.graphics.*;
import android.graphics.drawable.*;
import android.view.*;
import android.widget.*;
import org.json.*;
import java.io.*;
import java.util.*;
import java.util.zip.*;
import java.nio.charset.Charset;

/** 문서뷰어 (v3.1.0): 동영상 플레이어(VideoLibraryActivity)와 같은 목록 디자인 · ZIP 파일 이름 그대로 항목 이름 · 순서(정렬) 설정 · 읽기 화면 좌우 슬라이드 넘기기. */
public class DocumentLibraryActivity extends ViewerFontActivity {
  static final int PICK=101, EXPORT=102, EXPORT_ALL=103;
  final String PREF="document_library_v1";
  static final String[] SORT_LABELS={"최신 등록순","오래된 등록순","이름 오름차순","이름 내림차순"};
  static final String[] SORT_MODES={"newest","oldest","nameAsc","nameDesc"};
  JSONArray books=new JSONArray();
  LinearLayout root, list, selectionBar, readerArea, topActions;
  TextView screenTitle, selectionCount, progressLabel;
  ProgressBar progressBar;
  Spinner sortSpinner;
  Button addButton, exportAllButton;
  boolean selectionMode=false, reading=false;
  final LinkedHashSet<String> selected=new LinkedHashSet<>();
  int bg, surface, ink, muted, line, accent;
  boolean dark, busy=false, copying=false;
  String sortMode="newest";
  String transferLabel="";
  int transferPercent=0;
  String exportId=null, currentBook=null;
  ArrayList<String> pages=new ArrayList<>();
  int page=0;
  int volumeStart=0, volumeEnd=0;
  String volumeName="";
  String sharedVolumeRoot="";
  int renderedEnd=0, renderedStart=0;
  boolean shifting=false;
  boolean vertical=false;
  int viewMode=0, half=0;
  boolean spread=false, lastHalf=false;
  Bitmap pageBitmap;
  int bitmapPage=-1;
  File bitmapZip;
  int loadGeneration=0;
  // v3.1.3: 책 넘김 전환 — 인접 페이지 프리로드 캐시(메모리 한도 내 LruCache) · 보조 슬라이드 뷰 · 전환 상태
  LruCache<String,Bitmap> pageCache;
  int cacheGeneration=0;
  volatile int prefetchCenter=-1;
  volatile boolean prefetchRunning=false;
  FrameLayout pageHost;
  ImageView pageImage; // v3.1.2: 좌우 스와이프 이동(setTranslationX)은 페이지 이미지 뷰에만 적용한다. ◀ 이전 / 다음 ▶ 버튼·SeekBar·페이지 번호는 고정.
  ImageView pageSlide; // v3.1.3: 책 넘김 슬라이드 인 전용 보조 ImageView(pageHost 안에서 pageImage와 교대)
  TextView pageInfo;
  Button pagePrevButton, pageNextButton;
  boolean pageTransitionRunning=false;
  SeekBar pageSeek;
  TextView seekLabel;
  File currentZip;
  Button folderButton;
  LinearLayout reader;
  ScrollView scroll, listScroll; // scroll: 읽기 화면(세로 모드) 전용 · listScroll: 서재 목록 스크롤(v3.1.1 분리)
  int dp(int v){return (int)(v*getResources().getDisplayMetrics().density+.5f);}
  GradientDrawable rounded(int color,int border,int radius){GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(dp(radius));if(border!=Color.TRANSPARENT)d.setStroke(dp(1),border);return d;}
  GradientDrawable shape(int color){return rounded(color,line,16);}
  // 창작소 전체 선택모드 통일(v2.6.4/v2.9.0): ✓ 배지 없이 테마 2px 테두리 + 옅은 테마 배경.
  int blend(int base,int over,float ratio){int r=Math.round(Color.red(base)*(1f-ratio)+Color.red(over)*ratio),g=Math.round(Color.green(base)*(1f-ratio)+Color.green(over)*ratio),b=Math.round(Color.blue(base)*(1f-ratio)+Color.blue(over)*ratio);return Color.rgb(r,g,b);}
  GradientDrawable selectedShape(int radius){GradientDrawable chosen=rounded(blend(surface,accent,0.07f),accent,radius);chosen.setStroke(dp(2),accent);return chosen;}
  // v4.8.2: 더보기 하위 메뉴 색 버튼 공통 그라데이션 — 웹(--v482-grad)과 같은 180도 두 톤(위 88%+흰 → 아래 84%+검).
  GradientDrawable gradient(int base,int radius){GradientDrawable d=new GradientDrawable();d.setOrientation(GradientDrawable.Orientation.TOP_BOTTOM);int top=blend(base,0xFFFFFFFF,dark?0.18f:0.12f),bottom=blend(base,0xFF000000,dark?0.10f:0.16f);d.setColors(new int[]{top,bottom});d.setCornerRadius(dp(radius));d.setStroke(dp(1),bottom);return d;}
  // ⋮ 점 세 개를 버튼 정중앙에 놓는다(기본 Button 여백·글꼴 패딩으로 아래로 치우치던 문제 수정).
  TextView moreDots(){TextView more=new TextView(this);more.setText("⋮");more.setTextSize(22);more.setTextColor(ink);more.setTypeface(Typeface.DEFAULT,Typeface.BOLD);more.setGravity(Gravity.CENTER);more.setIncludeFontPadding(false);more.setPadding(0,0,0,0);more.setMinWidth(0);more.setMinimumWidth(0);more.setMinHeight(0);more.setMinimumHeight(0);more.setContentDescription("문서 더보기");return more;}
  TextView text(String s,int size,int color,boolean bold){TextView t=new TextView(this);t.setText(s);t.setTextSize(size);t.setTextColor(color);if(bold)t.setTypeface(Typeface.DEFAULT,Typeface.BOLD);t.setGravity(Gravity.CENTER_VERTICAL);return t;}
  Button button(String s,Runnable action){Button b=new Button(this);b.setText(s);b.setAllCaps(false);b.setTextSize(12);b.setTextColor(ink);b.setBackground(rounded(surface,line,16));b.setOnClickListener(v->action.run());return b;}
  void load(){try{books=new JSONArray(getSharedPreferences(PREF,0).getString("books","[]"));}catch(Exception e){books=new JSONArray();}}
  void save(){getSharedPreferences(PREF,0).edit().putString("books",books.toString()).apply();}
  File folder(){File f=new File(getFilesDir(),"document_library");f.mkdirs();return f;}
  File file(JSONObject b){String id=b.optString("id");if(!id.matches("[0-9a-fA-F-]{36}"))return null;return new File(folder(),id+".zip");}
  JSONObject book(String id){if(id==null)return null;for(int i=0;i<books.length();i++){JSONObject b=books.optJSONObject(i);if(b!=null&&id.equals(b.optString("id")))return b;}return null;}
  // 항목 이름: ZIP 파일 이름(.zip 제거) 그대로. 예전에 작품/권으로 나눠 저장한 문서도 title을 그대로 보여 유실 없이 호환한다.
  String bookTitle(JSONObject b){if(b==null)return "문서";String t=b.optString("title","").trim();if(t.isEmpty())t=b.optString("group","").trim();if(t.isEmpty())t="문서";return t;}
  static String cleanZipTitle(String name){String t=name==null?"":name.trim();t=t.replaceFirst("(?i)\\.zip$","").trim();return t.isEmpty()?"문서":t;}
  void colors(){dark=getSharedPreferences("creative_studio_prefs",0).getBoolean("dark_mode",false);bg=Color.parseColor(dark?"#17171B":"#F5F4F2");surface=Color.parseColor(dark?"#211F25":"#FFFFFF");ink=Color.parseColor(dark?"#F2F1F5":"#242328");muted=Color.parseColor(dark?"#A6A2AD":"#77737D");line=Color.parseColor(dark?"#38353F":"#E5E2DF");accent=Color.parseColor(dark?"#8F83AB":"#5D5870");getWindow().setStatusBarColor(bg);getWindow().setNavigationBarColor(bg);getWindow().getDecorView().setSystemUiVisibility(dark?0:View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);}
  @Override public void onCreate(Bundle b){
    super.onCreate(b);colors();load();vertical=false;
    sortMode=getSharedPreferences(PREF,0).getString("sort_mode","newest");
    root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setBackgroundColor(bg);root.setPadding(dp(16),dp(12),dp(16),dp(12));
    // 헤더: 동영상 플레이어와 동일(20sp 굵게 · 최소 40dp · 아래 8dp). 읽기 화면에서는 누르면 서재로 돌아간다.
    screenTitle=text("문서뷰어",20,ink,true);screenTitle.setMinHeight(dp(40));
    screenTitle.setOnClickListener(v->{if(!busy&&reading)home();});
    LinearLayout.LayoutParams hp=new LinearLayout.LayoutParams(-1,-2);hp.bottomMargin=dp(8);root.addView(screenTitle,hp);
    // 상단 버튼: [+ ZIP 등록](테마 채움) | [전체 다운로드](표면+테두리) — 동영상 플레이어와 같은 규격(48dp · radius 14).
    topActions=new LinearLayout(this);topActions.setOrientation(LinearLayout.HORIZONTAL);
    addButton=new Button(this);addButton.setText("＋  ZIP 등록");addButton.setAllCaps(false);addButton.setTextSize(14);addButton.setPadding(dp(8),0,dp(8),0);addButton.setTextColor(Color.WHITE);addButton.setBackground(gradient(accent,14));addButton.setOnClickListener(v->pick());
    LinearLayout.LayoutParams addParams=new LinearLayout.LayoutParams(0,dp(48),1);topActions.addView(addButton,addParams);
    exportAllButton=new Button(this);exportAllButton.setText("전체 다운로드");exportAllButton.setAllCaps(false);exportAllButton.setTextSize(14);exportAllButton.setPadding(dp(8),0,dp(8),0);exportAllButton.setTextColor(ink);exportAllButton.setBackground(rounded(surface,line,14));exportAllButton.setOnClickListener(v->exportAll());
    LinearLayout.LayoutParams allParams=new LinearLayout.LayoutParams(0,dp(48),1);allParams.leftMargin=dp(8);topActions.addView(exportAllButton,allParams);
    LinearLayout.LayoutParams topParams=new LinearLayout.LayoutParams(-1,-2);topParams.bottomMargin=dp(10);root.addView(topActions,topParams);
    // 순서 설정: 동영상 플레이어와 같은 정렬 선택(최신 등록순 · 오래된 등록순 · 이름 오름차순 · 이름 내림차순), 선택은 저장되어 다시 열어도 유지된다.
    sortSpinner=new Spinner(this);
    ArrayAdapter<String> sortAdapter=new ArrayAdapter<String>(this,android.R.layout.simple_spinner_item,SORT_LABELS){
      @Override public View getView(int position,View convertView,ViewGroup parent){View view=super.getView(position,convertView,parent);if(view instanceof TextView){TextView t=(TextView)view;t.setTextColor(ink);t.setTextSize(14);t.setPadding(dp(10),0,dp(10),0);}return view;}
      @Override public View getDropDownView(int position,View convertView,ViewGroup parent){View view=super.getDropDownView(position,convertView,parent);if(view instanceof TextView){((TextView)view).setTextColor(ink);((TextView)view).setTextSize(14);view.setBackgroundColor(surface);}return view;}
    };
    sortAdapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
    sortSpinner.setAdapter(sortAdapter);sortSpinner.setBackground(rounded(surface,line,10));
    int sortIndex=0;for(int i=0;i<SORT_MODES.length;i++)if(SORT_MODES[i].equals(sortMode)){sortIndex=i;break;}
    sortSpinner.setSelection(sortIndex);
    sortSpinner.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener(){
      public void onNothingSelected(android.widget.AdapterView<?> parent){}
      public void onItemSelected(android.widget.AdapterView<?> parent,View view,int position,long id){
        String next=SORT_MODES[Math.max(0,Math.min(position,SORT_MODES.length-1))];
        if(next.equals(sortMode))return;
        sortMode=next;getSharedPreferences(PREF,0).edit().putString("sort_mode",sortMode).apply();
        if(!reading&&list!=null)render();
      }
    });
    LinearLayout.LayoutParams sortParams=new LinearLayout.LayoutParams(-1,dp(44));sortParams.bottomMargin=dp(8);root.addView(sortSpinner,sortParams);
    progressLabel=text("",13,muted,false);progressLabel.setVisibility(View.GONE);root.addView(progressLabel);
    progressBar=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);progressBar.setMax(100);progressBar.setProgressTintList(android.content.res.ColorStateList.valueOf(accent));progressBar.setProgressBackgroundTintList(android.content.res.ColorStateList.valueOf(line));progressBar.setIndeterminateTintList(android.content.res.ColorStateList.valueOf(accent));progressBar.setVisibility(View.GONE);root.addView(progressBar,new LinearLayout.LayoutParams(-1,dp(8)));
    ScrollView sc=new ScrollView(this);sc.setFillViewport(true);list=new LinearLayout(this);list.setOrientation(LinearLayout.VERTICAL);sc.addView(list);
    listScroll=sc;root.addView(listScroll,new LinearLayout.LayoutParams(-1,0,1));
    // 읽기 화면 영역(서재에서는 GONE): 동영상 플레이어 화면을 열지 않고 같은 루트 안에서 전환한다.
    readerArea=new LinearLayout(this);readerArea.setOrientation(LinearLayout.VERTICAL);readerArea.setVisibility(View.GONE);root.addView(readerArea,new LinearLayout.LayoutParams(-1,0,1));
    buildSelectionBar();
    setContentView(root);
    render();
  }
  void buildSelectionBar(){
    selectionBar=new LinearLayout(this);selectionBar.setOrientation(LinearLayout.VERTICAL);selectionBar.setPadding(dp(12),dp(10),dp(12),dp(10));selectionBar.setBackground(rounded(surface,line,16));
    selectionCount=text("",15,ink,true);selectionBar.addView(selectionCount,new LinearLayout.LayoutParams(-1,dp(34)));
    LinearLayout actions=new LinearLayout(this);selectionBar.addView(actions);
    for(String label:new String[]{"취소","전체선택","삭제하기"}){
      Button b=button(label,()->{if(label.equals("취소"))exitSelection();else if(label.equals("전체선택"))selectAll();else confirmSelectedDelete();});b.setTextSize(12);b.setBackground(rounded(surface,line,12));
      LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(0,dp(48),1);p.rightMargin=dp(5);actions.addView(b,p);
    }
    root.addView(selectionBar,new LinearLayout.LayoutParams(-1,-2));selectionBar.setVisibility(View.GONE);
  }
  void toggleSelection(String id){if(busy)return;selectionMode=true;if(!selected.add(id))selected.remove(id);render();}
  void exitSelection(){selectionMode=false;selected.clear();render();}
  void selectAll(){for(int i=0;i<books.length();i++){JSONObject b=books.optJSONObject(i);if(b!=null)selected.add(b.optString("id"));}render();}
  void confirmSelectedDelete(){
    if(selected.isEmpty()){toast("선택한 문서가 없습니다.");return;}
    fontDialog().title("선택 문서 삭제").message(selected.size()+"개 ZIP 문서를 앱에서 삭제할까요? 원본은 삭제되지 않습니다.")
      .negative("취소",null).positive("삭제",(d,w)->{deleteSelected();}).show();
  }
  void deleteSelected(){
    JSONArray kept=new JSONArray();int failed=0;
    for(int i=0;i<books.length();i++){
      JSONObject b=books.optJSONObject(i);if(b==null)continue;
      String id=b.optString("id");
      if(!selected.contains(id)){kept.put(b);continue;}
      File target=file(b);
      if(target==null||(target.exists()&&!target.delete())){failed++;kept.put(b);continue;}
      getSharedPreferences(PREF,0).edit().remove("page_"+id).apply();
    }
    books=kept;save();if(failed>0)toast(failed+"개 문서를 삭제하지 못했습니다.");exitSelection();
  }
  /** 목록 정렬: 동영상 플레이어와 같은 규칙(최신 등록순=역순 · 오래된 등록순=등록 순 · 이름 오름/내림차순). */
  ArrayList<JSONObject> orderedBooks(){
    ArrayList<JSONObject> ordered=new ArrayList<>();
    for(int i=0;i<books.length();i++){JSONObject b=books.optJSONObject(i);if(b!=null)ordered.add(b);}
    if("oldest".equals(sortMode)){/* stored in registration order */}
    else if("nameAsc".equals(sortMode)||"nameDesc".equals(sortMode)){
      Collections.sort(ordered,(a,b)->bookTitle(a).compareToIgnoreCase(bookTitle(b)));
      if("nameDesc".equals(sortMode))Collections.reverse(ordered);
    }else Collections.reverse(ordered);
    return ordered;
  }
  void render(){
    if(list==null)return;
    list.removeAllViews();
    if(selectionBar!=null){selectionBar.setVisibility(selectionMode?View.VISIBLE:View.GONE);selectionCount.setText(selected.size()+"개 선택");}
    ArrayList<JSONObject> ordered=orderedBooks();
    if(ordered.isEmpty()){
      TextView empty=text("등록된 ZIP이 없습니다.",14,muted,false);empty.setPadding(dp(14),dp(22),dp(14),dp(22));list.addView(empty);return;
    }
    for(JSONObject b:ordered)addBookRow(b);
  }
  // 항목 카드 디자인은 동영상 플레이어(addVideoRow)와 동일: radius 16 · padding 14/8/10/8 · 최소 높이 64 · 아래 여백 10.
  void addBookRow(JSONObject b){
    String id=b.optString("id");
    LinearLayout card=new LinearLayout(this);card.setOrientation(LinearLayout.HORIZONTAL);card.setGravity(Gravity.CENTER_VERTICAL);
    card.setPadding(dp(14),dp(8),dp(10),dp(8));
    card.setBackground(selected.contains(id)?selectedShape(16):rounded(surface,line,16));
    card.setMinimumHeight(dp(64));
    card.setOnLongClickListener(v->{toggleSelection(id);return true;});
    card.setOnClickListener(v->{if(selectionMode)toggleSelection(id);});
    LinearLayout.LayoutParams cardParams=new LinearLayout.LayoutParams(-1,-2);cardParams.bottomMargin=dp(10);list.addView(card,cardParams);
    LinearLayout label=new LinearLayout(this);label.setOrientation(LinearLayout.VERTICAL);
    TextView nameView=text(bookTitle(b),15,ink,true);
    nameView.setMaxLines(2);nameView.setEllipsize(android.text.TextUtils.TruncateAt.END);
    label.addView(nameView);
    TextView sub=text("ZIP · "+b.optInt("count")+"장",12,muted,false);sub.setPadding(0,dp(3),0,0);label.addView(sub);
    card.addView(label,new LinearLayout.LayoutParams(0,-2,1));
    label.setOnClickListener(v->{if(selectionMode)toggleSelection(id);else openBook(id);});
    label.setOnLongClickListener(v->{toggleSelection(id);return true;});
    Button read=button("읽기",()->{if(selectionMode)toggleSelection(id);else openBook(id);});
    read.setTextSize(13);read.setMinWidth(0);read.setMinimumWidth(0);read.setPadding(dp(8),0,dp(8),0);
    read.setBackground(rounded(dark?Color.parseColor("#302D36"):Color.parseColor("#EFEDE9"),Color.TRANSPARENT,10));
    LinearLayout.LayoutParams readParams=new LinearLayout.LayoutParams(dp(65),dp(42));readParams.leftMargin=dp(8);card.addView(read,readParams);
    TextView more=moreDots();
    card.addView(more,new LinearLayout.LayoutParams(dp(42),dp(48)));
    more.setOnLongClickListener(v->{toggleSelection(id);return true;});
    more.setOnClickListener(v->{if(selectionMode){toggleSelection(id);return;}bookMenuPopup(more,id);});
  }
  static int natural(String a,String b){java.util.regex.Matcher x=java.util.regex.Pattern.compile("\\d+|\\D+").matcher(a.toLowerCase(Locale.ROOT)),y=java.util.regex.Pattern.compile("\\d+|\\D+").matcher(b.toLowerCase(Locale.ROOT));while(x.find()&&y.find()){String p=x.group(),q=y.group();int c;if(p.matches("\\d+")&&q.matches("\\d+")){c=Integer.compare(p.length(),q.length());if(c==0)c=p.compareTo(q);}else c=p.compareTo(q);if(c!=0)return c;}return a.compareToIgnoreCase(b);}
  void pick(){if(busy)return;Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("application/zip");i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true);startActivityForResult(i,PICK);}
  @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(result!=RESULT_OK||data==null)return;if(request==PICK){ArrayList<Uri> u=new ArrayList<>();if(data.getClipData()!=null)for(int i=0;i<data.getClipData().getItemCount();i++)u.add(data.getClipData().getItemAt(i).getUri());else if(data.getData()!=null)u.add(data.getData());importQueue(u,0);}else if(request==EXPORT&&exportId!=null&&data.getData()!=null){JSONObject b=book(exportId);exportId=null;if(b!=null)copyOut(b,data.getData());}else if(request==EXPORT_ALL&&data.getData()!=null)allToFolder(data.getData());}
  String display(Uri u){String n="문서.zip";try(android.database.Cursor c=getContentResolver().query(u,new String[]{android.provider.OpenableColumns.DISPLAY_NAME},null,null,null)){if(c!=null&&c.moveToFirst())n=c.getString(0);}catch(Exception ignored){}return n;}
  void setBusy(boolean value){busy=value;copying=value;if(addButton!=null)addButton.setEnabled(!value);if(exportAllButton!=null)exportAllButton.setEnabled(!value);}
  void importQueue(ArrayList<Uri> queue,int index){
    if(index>=queue.size()){finishTransfer();return;}
    setBusy(true);Uri uri=queue.get(index);String name=display(uri);
    showTransfer("ZIP 등록 "+(index+1)+"/"+queue.size()+" · "+name+" · 준비 중",0);
    long total=-1;try(android.database.Cursor c=getContentResolver().query(uri,new String[]{android.provider.OpenableColumns.SIZE},null,null,null)){if(c!=null&&c.moveToFirst()&&!c.isNull(0))total=c.getLong(0);}catch(Exception ignored){}
    final long expected=total;String id=UUID.randomUUID().toString();File dest=new File(folder(),id+".zip"),tmp=new File(folder(),id+".partial");
    new Thread(()->{try(InputStream in=getContentResolver().openInputStream(uri);OutputStream out=new FileOutputStream(tmp)){
      if(in==null)throw new IOException("파일 읽기 실패");
      byte[] buf=new byte[65536];int n;long copied=0;int last=-1;
      while((n=in.read(buf))!=-1){out.write(buf,0,n);copied+=n;int percent=expected>0?(int)Math.min(99,copied*100/expected):-1;if(percent!=last){last=percent;final int progress=percent;runOnUiThread(()->{showTransfer("ZIP 등록 "+(index+1)+"/"+queue.size()+" · "+name+" · "+(progress<0?"복사 중":progress+"%"),progress);});}}
      runOnUiThread(()->{showTransfer("ZIP 검사 중 · "+name,-1);});
      if(!tmp.renameTo(dest))throw new IOException("파일 저장 실패");
      ArrayList<String> entries=entries(dest);if(entries.isEmpty())throw new IOException("이미지 파일이 없습니다");
      JSONObject b=new JSONObject();
      b.put("id",id);
      // v3.1.0: ZIP 파일 이름(.zip 제거)만 항목 이름으로 깔끔하게 들어간다(작품/권 분리 입력 없음).
      b.put("title",cleanZipTitle(name));
      b.put("count",entries.size());
      runOnUiThread(()->{books.put(b);save();if(!reading)render();importQueue(queue,index+1);});
    }catch(Exception e){dest.delete();tmp.delete();runOnUiThread(()->{toast(name+": "+e.getMessage());importQueue(queue,index+1);});}}).start();
  }
  // ZIP UTF-8 flags still take precedence; MS949 handles older Korean archives.
  ZipFile openZip(File zip)throws IOException{return new ZipFile(zip,Charset.forName("MS949"));}
  ArrayList<String> entries(File zip)throws IOException{ArrayList<String> a=new ArrayList<>();try(ZipFile z=openZip(zip)){Enumeration<? extends ZipEntry> en=z.entries();while(en.hasMoreElements()){ZipEntry e=en.nextElement();String n=e.getName();if(!e.isDirectory()&&n.matches("(?i).*\\.(jpg|jpeg|png)$")&&!n.startsWith("__MACOSX/"))a.add(n);}}a.sort(DocumentLibraryActivity::natural);return a;}
  void openBook(String id){
    if(busy)return;JSONObject b=book(id);if(b==null)return;File f=file(b);if(f==null||!f.exists()){toast("ZIP 파일이 없습니다.");return;}
    final String bookId=id;currentBook=id;currentZip=f;
    new Thread(()->{try{ArrayList<String> p=entries(f);runOnUiThread(()->{
      if(currentBook==null||!bookId.equals(currentBook))return;
      pages=p;detectVolumeRoot();pages.sort((left,right)->natural(relativeVolumePath(left),relativeVolumePath(right)));
      page=Math.min(Math.max(0,getSharedPreferences(PREF,0).getInt("page_"+id,0)),Math.max(0,pages.size()-1));
      vertical=false;viewMode=0;half=0;lastHalf=false;setVolume(page);volumeScreen(book(currentBook));
    });}catch(Exception e){runOnUiThread(()->toast("ZIP을 읽지 못했습니다."));}}).start();
  }
  // 서재(목록)로 돌아가기.
  // v3.1.1: scroll 필드는 읽기 화면 전용이고 서재 목록 스크롤은 listScroll로 분리한다.
  // (v3.1.0은 페이지 모드에서 scroll=null로 덮어써, 뒤로가기 home()의 scroll.setVisibility에서 NPE로 앱이 중단됐다.)
  void home(){loadGeneration++;pageBitmap=null;bitmapPage=-1;currentBook=null;currentZip=null;reading=false;
    clearPageCache();pageTransitionRunning=false;
    screenTitle.setText("문서뷰어");topActions.setVisibility(View.VISIBLE);sortSpinner.setVisibility(View.VISIBLE);
    if(listScroll!=null)listScroll.setVisibility(View.VISIBLE);
    readerArea.setVisibility(View.GONE);readerArea.removeAllViews();reader=null;scroll=null;pageImage=null;pageSlide=null;pageHost=null;pageInfo=null;pagePrevButton=null;pageNextButton=null;
    render();
  }
  // A single wrapper directory around several stories is not itself a volume.
  void detectVolumeRoot(){
    sharedVolumeRoot="";
    if(pages.isEmpty())return;
    String first=pages.get(0);
    int slash=first.indexOf('/');
    if(slash<=0)return;
    String prefix=first.substring(0,slash+1);
    HashSet<String> childFolders=new HashSet<>();
    for(String name:pages){
      if(!name.startsWith(prefix))return;
      String relative=name.substring(prefix.length());
      int childSlash=relative.indexOf('/');
      if(childSlash<=0)return;
      childFolders.add(relative.substring(0,childSlash));
    }
    if(childFolders.size()>1)sharedVolumeRoot=prefix;
  }
  String relativeVolumePath(String name){return name.startsWith(sharedVolumeRoot)?name.substring(sharedVolumeRoot.length()):name;}
  String folderName(int index){String n=relativeVolumePath(pages.get(index));int slash=n.indexOf('/');return slash>0?n.substring(0,slash):"";}
  void setVolume(int index){
    if(pages.isEmpty()){volumeStart=volumeEnd=0;volumeName="";return;}
    String previousVolume=volumeName;
    volumeName=folderName(Math.max(0,Math.min(index,pages.size()-1)));
    if(!volumeName.equals(previousVolume))clearPageCache(); // v3.1.3: 권이 바뀌면 이전 권 페이지 캐시 정리
    volumeStart=0;volumeEnd=pages.size();
    if(!volumeName.isEmpty()){
      for(int i=0;i<pages.size();i++)if(folderName(i).equals(volumeName)){volumeStart=i;break;}
      volumeEnd=volumeStart;while(volumeEnd<pages.size()&&folderName(volumeEnd).equals(volumeName))volumeEnd++;
    }
    page=Math.max(volumeStart,Math.min(page,volumeEnd-1));
  }
  void goVolume(int direction){
    if(pages.isEmpty()||currentBook==null)return;
    int target=direction>0?volumeEnd:volumeStart-1;
    if(target<0||target>=pages.size()){toast("더 이상 권이 없습니다.");return;}
    page=target;half=0;lastHalf=false;setVolume(page);remember();volumeScreen(book(currentBook));
  }
  void styleReaderButton(Button b){b.setTextSize(14);b.setPadding(dp(8),0,dp(8),0);b.setBackground(rounded(surface,line,14));}
  void volumeScreen(JSONObject b){
    if(b==null)return;
    reading=true;
    topActions.setVisibility(View.GONE);sortSpinner.setVisibility(View.GONE);if(listScroll!=null)listScroll.setVisibility(View.GONE);selectionBar.setVisibility(View.GONE);
    readerArea.setVisibility(View.VISIBLE);readerArea.removeAllViews();
    screenTitle.setText(bookTitle(b)+(volumeName.isEmpty()?"":" · "+volumeName));
    LinearLayout controls=new LinearLayout(this);controls.setGravity(Gravity.CENTER_VERTICAL);readerArea.addView(controls);
    Button back=button("← 서재",()->home()),mode=button(viewMode==0?"일반 보기":viewMode==1?"분할 보기 (좌→우)":"분할 보기 (우→좌)",()->{}),folders=button("권 목록",()->chooseFolder(b,folderButton));folderButton=folders;
    styleReaderButton(back);styleReaderButton(mode);styleReaderButton(folders);
    mode.setOnClickListener(v->{PopupMenu menu=new PopupMenu(this,mode);String[] labels={"일반 보기","분할 보기 (좌→우)","분할 보기 (우→좌)"};for(int i=0;i<labels.length;i++){final int choice=i;menu.getMenu().add(0,i,i,labels[i]).setCheckable(true).setChecked(viewMode==i).setOnMenuItemClickListener(item->{viewMode=choice;half=0;lastHalf=false;volumeScreen(b);return true;});}showFontMenu(menu);});
    LinearLayout.LayoutParams first=new LinearLayout.LayoutParams(0,dp(48),1);first.rightMargin=dp(8);controls.addView(back,first);
    LinearLayout.LayoutParams middle=new LinearLayout.LayoutParams(0,dp(48),1);middle.rightMargin=dp(8);controls.addView(mode,middle);
    controls.addView(folders,new LinearLayout.LayoutParams(0,dp(48),1));
    reader=new LinearLayout(this);reader.setOrientation(LinearLayout.VERTICAL);reader.setGravity(Gravity.CENTER_HORIZONTAL);
    LinearLayout.LayoutParams viewportParams=new LinearLayout.LayoutParams(-1,0,1);viewportParams.topMargin=dp(16);
    if(vertical){
      scroll=new ScrollView(this);
      readerArea.addView(scroll,viewportParams);
      scroll.addView(reader);
    }else{
      scroll=null;
      android.widget.FrameLayout viewport=new android.widget.FrameLayout(this);
      viewport.setClipChildren(true);viewport.setClipToPadding(true);
      readerArea.addView(viewport,viewportParams);
      viewport.addView(reader,new android.widget.FrameLayout.LayoutParams(-1,-1));
      // v3.1.0: 이미지 뷰어처럼 좌우로 슬라이드하면 이전/다음 장으로 넘어간다.
      installSwipe(viewport);
    }
    pageSeek=null;seekLabel=null;
    if(!vertical){
      LinearLayout seekRow=new LinearLayout(this);seekRow.setGravity(Gravity.CENTER_VERTICAL);
      LinearLayout.LayoutParams seekRowParams=new LinearLayout.LayoutParams(-1,dp(48));seekRowParams.topMargin=dp(8);readerArea.addView(seekRow,seekRowParams);
      pageSeek=new SeekBar(this);pageSeek.setMax(Math.max(0,volumeEnd-volumeStart-1));
      seekRow.addView(pageSeek,new LinearLayout.LayoutParams(0,dp(44),1));
      seekLabel=text("",12,muted,false);seekLabel.setGravity(Gravity.CENTER);
      seekRow.addView(seekLabel,new LinearLayout.LayoutParams(dp(78),-1));
      pageSeek.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){
        public void onStartTrackingTouch(SeekBar bar){}
        public void onProgressChanged(SeekBar bar,int progress,boolean fromUser){if(fromUser)seekLabel.setText((progress+1)+" / "+(volumeEnd-volumeStart));}
        public void onStopTrackingTouch(SeekBar bar){int target=volumeStart+bar.getProgress();if(target!=page||half!=0){int dir=target>=page?1:-1;page=target;half=0;lastHalf=false;remember();turnPage(dir,false);}}
      });
    }
    renderPages();
  }
  /** 읽기 화면 좌우 스와이프: 손가락을 따라 살짝 이동하고, 일정 거리(48dp) 또는 빠른 플릭이면 이전/다음 장.
   *  v3.1.1: ACTION_DOWN을 소비(return true)해야 뷰포트가 이 제스처의 터치 대상이 되어 ACTION_MOVE/ACTION_UP이 계속 이 리스너로 들어온다.
   *  (v3.1.0은 DOWN에서 false를 반환해 mFirstTouchTarget이 없었고, 이후 MOVE/UP이 리스너에 오지 않아 스와이프가 아예 동작하지 않았다.)
   *  버튼은 ViewGroup이 자식에게 먼저 DOWN을 보내므로(자식이 소비) 그대로 눌린다.
   *  v3.1.2: 이동(setTranslationX)은 페이지만 감싸는 pageImage(이미지 뷰)에만 건다. reader(이미지+페이지 번호+◀ 이전/다음 ▶ 버튼 행의 부모)를
   *  움직이면 버튼 행까지 페이지와 함께 밀려 화면이 흔들리므로, 버튼 행·페이지 번호·SeekBar는 스와이프 중에도 0px 고정이다. */
  void installSwipe(View target){
    final float threshold=dp(48), flickDistance=dp(18), startSlack=dp(8), maxPull=dp(56);
    final float[] start=new float[4]; // downX, downY, downTime, tracking
    target.setOnTouchListener((v,event)->{
      switch(event.getActionMasked()){
        case MotionEvent.ACTION_DOWN:
          start[0]=event.getX();start[1]=event.getY();start[2]=System.currentTimeMillis();start[3]=1;return true;
        case MotionEvent.ACTION_MOVE:
          if(start[3]==1&&pageImage!=null){
            if(pageTransitionRunning)return true;
            float dx=event.getX()-start[0],dy=event.getY()-start[1];
            if(Math.abs(dx)>startSlack&&Math.abs(dx)>Math.abs(dy)*1.2f){
              float pull=Math.max(-maxPull,Math.min(maxPull,dx*0.28f));
              pageImage.animate().cancel();
              pageImage.setTranslationX(pull);
            }
          }
          return true;
        case MotionEvent.ACTION_UP:
          if(start[3]==1){
            start[3]=0;
            float dx=event.getX()-start[0],dy=event.getY()-start[1];
            long dt=System.currentTimeMillis()-(long)start[2];
            boolean horizontal=Math.abs(dx)>Math.abs(dy)*1.2f;
            boolean swipe=horizontal&&(Math.abs(dx)>=threshold||(Math.abs(dx)>=flickDistance&&dt>0&&dt<350));
            if(swipe){
              if(pageImage!=null&&pageTransitionRunning){pageImage.animate().cancel();pageImage.setTranslationX(0f);}
              if(!busy&&pages.size()>1&&!pageTransitionRunning)movePage(dx<0?1:-1);
              else resetReaderOffset();
            }else resetReaderOffset();
          }
          return true;
        case MotionEvent.ACTION_CANCEL:
          start[3]=0;resetReaderOffset();return true;
      }
      return true;
    });
  }
  /** v3.1.2: 복귀 애니메이션도 페이지 이미지 뷰에만 적용한다(버튼 행·SeekBar·페이지 번호는 움직이지 않음).
   *  v3.1.3: 책 넘김 슬라이드가 진행 중이면 건드리지 않는다. */
  void resetReaderOffset(){
    if(pageImage==null)return;
    if(pageTransitionRunning)return;
    if(pageImage.getTranslationX()!=0f)pageImage.animate().translationX(0f).setDuration(160).start();
  }
  void chooseFolder(JSONObject b,View anchor){
    ArrayList<String> folders=new ArrayList<>();
    for(int index=0;index<pages.size();index++){String folder=folderName(index);if(!folder.isEmpty()&&!folders.contains(folder))folders.add(folder);}
    folders.sort(DocumentLibraryActivity::natural);
    if(folders.isEmpty()){toast("폴더로 나뉜 권이 없습니다.");return;}
    if(anchor==null)anchor=screenTitle;
    PopupMenu popup=new PopupMenu(this,anchor);
    for(int i=0;i<folders.size();i++){final String folder=folders.get(i);popup.getMenu().add(folder).setOnMenuItemClickListener(item->{for(int j=0;j<pages.size();j++)if(folder.equals(folderName(j))){page=j;half=0;lastHalf=false;setVolume(page);remember();volumeScreen(b);break;}return true;});}
    showFontMenu(popup);
  }
  void remember(){if(currentBook!=null)getSharedPreferences(PREF,0).edit().putInt("page_"+currentBook,page).apply();}
  void renderPages(){
    if(scroll!=null)scroll.setOnScrollChangeListener((View.OnScrollChangeListener)null);
    if(reader==null)return;
    if(pageImage!=null){pageImage.animate().cancel();pageImage.setTranslationX(0f);}
    if(pageSlide!=null){pageSlide.animate().cancel();pageSlide.setTranslationX(0f);}
    pageTransitionRunning=false;pageImage=null;pageSlide=null;pageHost=null;pageInfo=null;pagePrevButton=null;pageNextButton=null;
    reader.removeAllViews();if(pages.isEmpty())return;
    if(!vertical&&pageSeek!=null&&seekLabel!=null){pageSeek.setProgress(Math.max(0,page-volumeStart));seekLabel.setText((page-volumeStart+1)+" / "+(volumeEnd-volumeStart));}
    reader.setPadding(0,vertical?dp(24):0,0,vertical?dp(20):0);
    reader.setGravity(vertical?Gravity.CENTER_HORIZONTAL:Gravity.CENTER);
    if(vertical){
      // Keep a bounded, reversible window. Pages removed at the top must be
      // restored when scrolling upward, rather than permanently discarded.
      renderedEnd=page;
      renderedStart=page;
      appendWindow();
      scroll.setOnScrollChangeListener((View.OnScrollChangeListener)(v,x,y,ox,oy)->{
        if(shifting)return;
        View child=scroll.getChildAt(0);if(child==null)return;
        if(child.getHeight()-y-scroll.getHeight()<dp(700)&&renderedEnd<volumeEnd)appendWindow();
        if(y<dp(650)&&renderedStart>volumeStart)prependWindow();
        if(reader.getChildCount()>9&&y>dp(1800)&&renderedEnd<volumeEnd){
          View first=reader.getChildAt(0);int height=first.getHeight();
          if(height>0){
            shifting=true;reader.removeViewAt(0);renderedStart++;page=renderedStart;remember();
            scroll.post(()->{scroll.scrollTo(0,Math.max(0,y-height));shifting=false;});
          }
        }
      });
    }else{
      // Keep page mode within the available viewport, including the seek bar.
      // The image takes only the remaining height instead of expanding the ScrollView.
      // v3.1.2: 페이지 이미지만 따로 감싸 clipChildren/clipToPadding으로 스와이프 중에도 이미지 컨테이너 밖(버튼 행·페이지 번호)으로 삐져나오지 않게 한다.
      // v3.1.3: 같은 pageHost 안에 보조 이미지 뷰(pageSlide)를 하나 더 둔다 — 페이지를 넘길 때 화면을 다시 만들지 않고
      //         현재 이미지는 반대편으로 밀려 나가고 새 페이지는 이쪽에서 부드럽게 들어오는 책 넘김 전환을 하기 위해서다.
      pageHost=new FrameLayout(this);
      pageHost.setClipChildren(true);pageHost.setClipToPadding(true);
      reader.addView(pageHost,new LinearLayout.LayoutParams(-1,0,1));
      ImageView image=new ImageView(this);
      image.setAdjustViewBounds(false);
      image.setScaleType(ImageView.ScaleType.FIT_CENTER);
      pageHost.addView(image,new android.widget.FrameLayout.LayoutParams(-1,-1));
      pageImage=image;
      ImageView slide=new ImageView(this);
      slide.setAdjustViewBounds(false);
      slide.setScaleType(ImageView.ScaleType.FIT_CENTER);
      slide.setVisibility(View.INVISIBLE);
      pageHost.addView(slide,new android.widget.FrameLayout.LayoutParams(-1,-1));
      pageSlide=slide;
      TextView info=text("",14,muted,false);reader.addView(info,new LinearLayout.LayoutParams(-1,dp(22)));
      pageInfo=info;
      LinearLayout bar=new LinearLayout(this);reader.addView(bar);
      Button prev=button("◀ 이전",()->movePage(-1)),next=button("다음 ▶",()->movePage(1));
      styleReaderButton(prev);styleReaderButton(next);
      pagePrevButton=prev;pageNextButton=next;
      showPage(image,info,prev,next);
      LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(0,dp(48),1);p.rightMargin=dp(8);bar.addView(prev,p);bar.addView(next,new LinearLayout.LayoutParams(0,dp(48),1));
    }
  }
  void movePage(int direction){
    if(pages.isEmpty()||currentBook==null)return;
    if(spread&&viewMode!=0&&((direction>0&&half==0)||(direction<0&&half==1))){half=direction>0?1:0;turnPage(direction,true);return;}
    int target=page+direction;
    if(target<volumeStart||target>=volumeEnd){
      int adjacent=direction>0?volumeEnd:volumeStart-1;
      if(adjacent<0||adjacent>=pages.size()){toast("더 이상 권이 없습니다.");return;}
      page=adjacent;setVolume(page);half=0;lastHalf=direction<0;remember();volumeScreen(book(currentBook));return;
    }
    page=target;half=0;lastHalf=direction<0;remember();turnPage(direction,true);
  }
  void showPage(ImageView image,TextView info,Button prev,Button next){
    if(pages.isEmpty()||page<0||page>=pages.size())return;
    final int generation=++loadGeneration,index=page;
    final File zip=currentZip;
    spread=false;prev.setEnabled(false);next.setEnabled(false);
    info.setText((page-volumeStart+1)+" / "+(volumeEnd-volumeStart));
    if(zip==null){info.setText("이미지를 읽지 못했습니다.");prev.setEnabled(true);next.setEnabled(true);return;}
    final String name=pages.get(index);
    if(pageBitmap!=null&&bitmapPage==index&&zip.equals(bitmapZip)){displayPage(pageBitmap,image,info,prev,next);prefetchAround(index);return;}
    // v3.1.3: 미리 디코딩해 둔 인접 페이지 캐시에 있으면 기다리지 않고 바로 표시한다.
    Bitmap cached=getCachedPage(zip,name);
    if(cached!=null&&!cached.isRecycled()){pageBitmap=cached;bitmapPage=index;bitmapZip=zip;displayPage(cached,image,info,prev,next);prefetchAround(index);return;}
    pageBitmap=null;bitmapPage=-1;
    new Thread(()->{
      Bitmap bmp=decodePage(zip,name);
      final Bitmap result=bmp;
      runOnUiThread(()->{
        if(generation!=loadGeneration||currentBook==null){if(result!=null)result.recycle();return;}
        if(result==null){info.setText("이미지를 읽지 못했습니다.");prev.setEnabled(true);next.setEnabled(true);return;}
        putCachedPage(zip,name,result);
        pageBitmap=result;bitmapPage=index;bitmapZip=zip;displayPage(result,image,info,prev,next);prefetchAround(index);
      });
    }).start();
  }
  /* ---------- v3.1.3: 문서뷰어 책 넘김 전환 · 인접 페이지 캐시 ---------- */
  LruCache<String,Bitmap> pageCache(){
    if(pageCache==null){
      int max=(int)Math.min(96L*1024*1024,Math.max(24L*1024*1024,Runtime.getRuntime().maxMemory()/8));
      pageCache=new LruCache<String,Bitmap>(max){
        @Override protected int sizeOf(String key,Bitmap value){return value==null?0:value.getByteCount();}
      };
    }
    return pageCache;
  }
  String cacheKey(File zip,String name){return (zip==null?"":zip.getAbsolutePath())+"#"+name;}
  Bitmap getCachedPage(File zip,String name){if(zip==null||name==null)return null;try{return pageCache().get(cacheKey(zip,name));}catch(Exception ignored){return null;}}
  void putCachedPage(File zip,String name,Bitmap bmp){if(zip==null||name==null||bmp==null||bmp.isRecycled())return;try{pageCache().put(cacheKey(zip,name),bmp);}catch(Exception ignored){}}
  void clearPageCache(){cacheGeneration++;prefetchCenter=-1;if(pageCache!=null){try{pageCache.evictAll();}catch(Exception ignored){}}}
  Bitmap decodePage(File zip,String name){
    Bitmap bmp=null;
    try(ZipFile z=openZip(zip)){
      ZipEntry entry=z.getEntry(name);
      if(entry!=null){
        BitmapFactory.Options o=new BitmapFactory.Options();o.inJustDecodeBounds=true;
        try(InputStream in=z.getInputStream(entry)){BitmapFactory.decodeStream(in,null,o);}
        o.inSampleSize=1;int maxWidth=3200;
        while(o.outWidth/o.inSampleSize>maxWidth||o.outHeight/o.inSampleSize>3000)o.inSampleSize*=2;
        o.inJustDecodeBounds=false;
        try(InputStream in=z.getInputStream(entry)){bmp=BitmapFactory.decodeStream(in,null,o);}
      }
    }catch(Exception ignored){}
    return bmp;
  }
  /* 현재 페이지 기준 이전·다음 5장 안팎(다음 1 → 이전 1 → 다음 2 …)을 백그라운드 한 스레드에서 미리 디코딩한다.
     캐시는 바이트 한도(LruCache)로 자동 정리되고 책·권이 바뀌면(cacheGeneration) 늦게 끝난 결과를 버린다. */
  void prefetchAround(int center){
    if(vertical||currentBook==null||currentZip==null||pages.isEmpty()||!reading)return;
    prefetchCenter=center;
    if(prefetchRunning)return;
    prefetchRunning=true;
    final File zip=currentZip;final String bookId=currentBook;final int cg=cacheGeneration;final int vStart=volumeStart,vEnd=volumeEnd;
    new Thread(()->{
      try{
        int done=-1;
        while(true){
          int c=prefetchCenter;
          if(done==c)break;
          done=c;
          for(int offset:new int[]{1,-1,2,-2,3}){
            if(!(reading&&currentBook!=null&&bookId.equals(currentBook)&&cg==cacheGeneration&&zip.equals(currentZip)))return;
            int idx=c+offset;
            if(idx<vStart||idx>=vEnd)continue;
            String name=pages.get(idx),key=cacheKey(zip,name);
            if(pageCache().get(key)!=null)continue;
            Bitmap bmp=null;
            try{bmp=decodePage(zip,name);}catch(Exception ignored){}
            if(bmp==null)continue;
            if(reading&&currentBook!=null&&bookId.equals(currentBook)&&cg==cacheGeneration&&zip.equals(currentZip))putCachedPage(zip,name,bmp);
            else bmp.recycle();
          }
        }
      }finally{prefetchRunning=false;}
    },"document-page-prefetch").start();
  }
  void syncPageSeek(){if(!vertical&&pageSeek!=null&&seekLabel!=null){pageSeek.setProgress(Math.max(0,page-volumeStart));seekLabel.setText((page-volumeStart+1)+" / "+(volumeEnd-volumeStart));}}
  /* v3.1.3: 페이지 전환 — 뷰를 다시 만들지 않는다.
     · 캐시에 있으면 즉시(또는 180ms 슬라이드로) 교체한다.
     · 아직 없으면 지금 보이는 이미지를 절대 비우지 않고, 백그라운드 디코딩이 끝나는 순간에만 교체한다(검은 화면 0).
     · 새 페이지는 보조 뷰(pageSlide)에 준비한 뒤 현재 이미지는 반대편으로 밀려 나가고 새 이미지는 이쪽에서 들어온다(책 넘김). */
  void turnPage(int direction,boolean animate){
    if(reader==null||pages.isEmpty()||currentZip==null)return;
    if(vertical||pageImage==null||pageSlide==null||pageHost==null){renderPages();return;}
    finishPageSlide();
    if(pageInfo!=null)pageInfo.setText((page-volumeStart+1)+" / "+(volumeEnd-volumeStart));
    syncPageSeek();
    final int index=page;
    final File zip=currentZip;
    if(index<0||index>=pages.size())return;
    final String name=pages.get(index);
    Bitmap full=null;
    if(pageBitmap!=null&&bitmapPage==index&&zip.equals(bitmapZip)&&!pageBitmap.isRecycled())full=pageBitmap;
    if(full==null)full=getCachedPage(zip,name);
    if(full!=null&&!full.isRecycled()){showTurnedPage(full,index,zip,direction,animate);return;}
    // 캐시 미스: 이전 이미지를 그대로 유지한 채 디코딩하고, 준비되는 순간 슬라이드로 교체한다.
    spread=false;
    resetReaderOffset();
    final int generation=++loadGeneration;
    if(pagePrevButton!=null)pagePrevButton.setEnabled(false);
    if(pageNextButton!=null)pageNextButton.setEnabled(false);
    new Thread(()->{
      Bitmap bmp=decodePage(zip,name);
      final Bitmap result=bmp;
      runOnUiThread(()->{
        if(generation!=loadGeneration||currentBook==null){if(result!=null)result.recycle();return;}
        if(result==null){if(pageInfo!=null)pageInfo.setText("이미지를 읽지 못했습니다.");if(pagePrevButton!=null)pagePrevButton.setEnabled(true);if(pageNextButton!=null)pageNextButton.setEnabled(true);return;}
        putCachedPage(zip,name,result);
        showTurnedPage(result,index,zip,direction,animate);
      });
    }).start();
  }
  void showTurnedPage(Bitmap full,int index,File zip,int direction,boolean animate){
    if(pageImage==null||pageSlide==null||pageHost==null){renderPages();return;}
    pageBitmap=full;bitmapPage=index;bitmapZip=zip;
    pageSlide.animate().cancel();
    pageSlide.setTranslationX(0f);
    pageSlide.setImageBitmap(null);
    displayPage(full,pageSlide,pageInfo,pagePrevButton,pageNextButton);
    syncPageSeek();
    int width=pageHost.getWidth();if(width<=0)width=getResources().getDisplayMetrics().widthPixels;
    if(!animate||width<=0){finishPageSwap();prefetchAround(index);return;} // 캐시 점프 등 즉시 교체
    final float w=width;
    final float inX=direction>0?w:-w; // 다음 장: 오른쪽에서 들어와 왼쪽으로 나감 · 이전 장: 왼쪽에서 들어와 오른쪽으로 나감
    final float outX=direction>0?-w:w;
    final ImageView outgoing=pageImage;
    outgoing.animate().cancel();
    pageSlide.setTranslationX(inX);
    pageSlide.setVisibility(View.VISIBLE);
    pageTransitionRunning=true;
    outgoing.animate().translationX(outX).setDuration(180).setInterpolator(new android.view.animation.DecelerateInterpolator()).withEndAction(()->{if(pageTransitionRunning)finishPageSlide();}).start();
    pageSlide.animate().translationX(0f).setDuration(180).setInterpolator(new android.view.animation.DecelerateInterpolator()).start();
    prefetchAround(index);
  }
  void finishPageSwap(){
    ImageView old=pageImage;
    ImageView arrived=pageSlide;
    pageImage=arrived;pageSlide=old;
    if(pageImage!=null){pageImage.animate().cancel();pageImage.setTranslationX(0f);pageImage.setVisibility(View.VISIBLE);}
    if(pageSlide!=null){pageSlide.animate().cancel();pageSlide.setTranslationX(0f);pageSlide.setImageBitmap(null);pageSlide.setVisibility(View.INVISIBLE);}
  }
  void finishPageSlide(){if(!pageTransitionRunning)return;pageTransitionRunning=false;finishPageSwap();}
  void displayPage(Bitmap bmp,ImageView image,TextView info,Button prev,Button next){
    if(bmp==null||bmp.isRecycled()){prev.setEnabled(true);next.setEnabled(true);return;}
    // 폭 1px 이미지는 반으로 나누면 createBitmap 폭 0으로 IllegalArgumentException이 난다.
    spread=viewMode!=0&&bmp.getWidth()>bmp.getHeight()&&bmp.getWidth()>=2;
    if(lastHalf){half=spread?1:0;lastHalf=false;}
    if(!spread)half=0;
    if(spread){
      boolean right=viewMode==1?half==1:half==0;
      int mid=bmp.getWidth()/2;
      image.setImageBitmap(Bitmap.createBitmap(bmp,right?mid:0,0,right?bmp.getWidth()-mid:mid,bmp.getHeight()));
      info.setText((page-volumeStart+1)+" / "+(volumeEnd-volumeStart)+" · "+(right?"오른쪽":"왼쪽"));
    }else image.setImageBitmap(bmp);
    prev.setEnabled(true);next.setEnabled(true);
  }
  void appendWindow(){
    int end=Math.min(renderedEnd+2,volumeEnd);
    while(renderedEnd<end)addImage(renderedEnd++);
    if(renderedEnd==volumeEnd){
      LinearLayout nav=new LinearLayout(this);nav.setPadding(0,dp(20),0,dp(12));reader.addView(nav);
      Button previous=button("◀ 이전 권",()->goVolume(-1)),next=button("다음 권 ▶",()->goVolume(1));
      styleReaderButton(previous);styleReaderButton(next);
      previous.setEnabled(volumeStart>0);next.setEnabled(volumeEnd<pages.size());
      LinearLayout.LayoutParams left=new LinearLayout.LayoutParams(0,dp(52),1);left.rightMargin=dp(8);nav.addView(previous,left);nav.addView(next,new LinearLayout.LayoutParams(0,dp(52),1));
    }
  }
  void prependWindow(){
    if(shifting||renderedStart<=volumeStart)return;
    // Insert before the first visible page, retaining the user's viewport.
    shifting=true;
    int oldY=scroll.getScrollY();
    int oldHeight=reader.getHeight();
    int start=Math.max(volumeStart,renderedStart-2);
    for(int i=renderedStart-1;i>=start;i--)addImageAt(i,0);
    renderedStart=start;page=start;remember();
    reader.requestLayout();
    reader.post(()->{int delta=Math.max(0,reader.getHeight()-oldHeight);scroll.scrollTo(0,oldY+delta);shifting=false;});
  }
  void addImageAt(int index,int position){
    ImageView image=new ImageView(this);image.setAdjustViewBounds(true);image.setScaleType(ImageView.ScaleType.FIT_CENTER);
    LinearLayout.LayoutParams imageParams=new LinearLayout.LayoutParams(-1,-2);if(vertical)imageParams.bottomMargin=5;reader.addView(image,position,imageParams);
    loadImage(index,image);
  }
  void addImage(int index){ImageView image=new ImageView(this);image.setAdjustViewBounds(true);image.setScaleType(ImageView.ScaleType.FIT_CENTER);LinearLayout.LayoutParams imageParams=new LinearLayout.LayoutParams(-1,-2);if(vertical)imageParams.bottomMargin=5;reader.addView(image,imageParams);loadImage(index,image);}
  void loadImage(int index,ImageView image){if(index<0||index>=pages.size()||currentZip==null)return;String name=pages.get(index);File zip=currentZip;new Thread(()->{try(ZipFile z=openZip(zip)){ZipEntry e=z.getEntry(name);if(e==null)return;BitmapFactory.Options o=new BitmapFactory.Options();o.inJustDecodeBounds=true;try(InputStream in=z.getInputStream(e)){BitmapFactory.decodeStream(in,null,o);}o.inSampleSize=1;while(o.outWidth/o.inSampleSize>1600||o.outHeight/o.inSampleSize>3000)o.inSampleSize*=2;o.inJustDecodeBounds=false;Bitmap bmp;try(InputStream in=z.getInputStream(e)){bmp=BitmapFactory.decodeStream(in,null,o);}runOnUiThread(()->{if(image.getParent()!=null)image.setImageBitmap(bmp);else if(bmp!=null)bmp.recycle();});}catch(Exception ignored){} }).start();}
  // ⋮ 메뉴: 동영상 플레이어와 같은 단순한 구성(이름 수정 · ZIP 다운로드 · 삭제).
  void bookMenuPopup(View anchor,String id){
    if(busy)return;
    JSONObject b=book(id);if(b==null)return;
    PopupMenu menu=new PopupMenu(this,anchor);
    menu.getMenu().add("이름 수정").setOnMenuItemClickListener(item->{rename(b);return true;});
    menu.getMenu().add("ZIP 다운로드").setOnMenuItemClickListener(item->{exportOne(id);return true;});
    menu.getMenu().add("삭제").setOnMenuItemClickListener(item->{confirmDelete(id);return true;});
    showFontMenu(menu);
  }
  void rename(JSONObject b){
    EditText input=new EditText(this);input.setSingleLine(true);input.setText(bookTitle(b));
    fontDialog().title("문서 이름 수정").view(input).negative("취소",null).positive("저장",(d,w)->{
      String value=input.getText().toString().trim();
      if(value.isEmpty()){toast("이름을 입력해 주세요.");return;}
      try{b.put("title",value);save();render();}catch(Exception ignored){}
    }).show();
  }
  void confirmDelete(String id){
    JSONObject b=book(id);if(b==null)return;
    fontDialog().title("문서 삭제").message("앱에 복사된 ZIP 문서를 삭제할까요? 원본 파일은 삭제하지 않습니다.").negative("취소",null).positive("삭제",(d,w)->{
      JSONArray next=new JSONArray();for(int j=0;j<books.length();j++){JSONObject o=books.optJSONObject(j);if(o!=null&&!id.equals(o.optString("id")))next.put(o);}
      File f=file(b);if(f!=null&&f.exists())f.delete();
      getSharedPreferences(PREF,0).edit().remove("page_"+id).apply();
      books=next;save();render();
      if(reading&&id.equals(currentBook))home();
    }).show();
  }
  void exportOne(String id){if(busy)return;exportId=id;JSONObject b=book(id);if(b==null)return;Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("application/zip");i.putExtra(Intent.EXTRA_TITLE,bookTitle(b)+".zip");startActivityForResult(i,EXPORT);}
  void showTransfer(String label,int percent){
    transferLabel=label;transferPercent=percent;
    if(progressLabel!=null){progressLabel.setVisibility(View.VISIBLE);progressLabel.setText(label);}
    if(progressBar!=null){progressBar.setVisibility(View.VISIBLE);progressBar.setIndeterminate(percent<0);if(percent>=0)progressBar.setProgress(percent);}
  }
  void finishTransfer(){setBusy(false);transferLabel="";transferPercent=0;if(progressLabel!=null)progressLabel.setVisibility(View.GONE);if(progressBar!=null)progressBar.setVisibility(View.GONE);home();}
  void copyOut(JSONObject b,Uri uri){
    if(busy)return;File src=file(b);if(src==null||!src.exists()){toast("ZIP 파일이 없습니다.");return;}
    setBusy(true);showTransfer("ZIP 다운로드 · 준비 중",0);
    new Thread(()->{try{
      copyZip(src,uri,0,src.length(),"ZIP 다운로드 · "+bookTitle(b));
      runOnUiThread(()->{showTransfer("다운로드 완료",100);toast("다운로드 완료");finishTransfer();});
    }catch(Exception e){runOnUiThread(()->{toast("다운로드 실패: "+e.getMessage());finishTransfer();});}}).start();
  }
  void copyZip(File src,Uri dest,long offset,long total,String label)throws IOException{
    try(InputStream in=new FileInputStream(src);OutputStream out=getContentResolver().openOutputStream(dest)){
      if(out==null)throw new IOException("파일 저장 실패");byte[] buf=new byte[65536];int n,last=-2;long done=offset;
      while((n=in.read(buf))!=-1){out.write(buf,0,n);done+=n;int p=total>0?(int)Math.min(99,done*100.0/total):-1;if(p!=last){last=p;final int percent=p;runOnUiThread(()->showTransfer(label+" · "+(percent<0?"복사 중":percent+"%"),percent));}}
    }
  }
  void exportAll(){if(busy)return;Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);startActivityForResult(i,EXPORT_ALL);}
  void allToFolder(Uri tree){
    if(busy)return;final ArrayList<JSONObject> snapshot=new ArrayList<>();long size=0;
    for(JSONObject b:orderedBooks()){File src=file(b);if(src!=null&&src.exists()){snapshot.add(b);size+=src.length();}}
    if(snapshot.isEmpty()){toast("다운로드할 ZIP이 없습니다.");return;}
    final long totalBytes=size;setBusy(true);showTransfer("전체 다운로드 · 준비 중",0);
    new Thread(()->{int success=0;long copied=0;try{
      Uri parent=DocumentsContract.buildDocumentUriUsingTree(tree,DocumentsContract.getTreeDocumentId(tree));HashSet<String> used=new HashSet<>();
      for(int i=0;i<snapshot.size();i++){
        JSONObject b=snapshot.get(i);File src=file(b);String name=bookTitle(b).replaceAll("[\\\\/:*?\"<>|]","_")+".zip";String base=name;int n=2;while(!used.add(name.toLowerCase(Locale.ROOT)))name=base.replace(".zip"," ("+(n++)+").zip");
        Uri dest=DocumentsContract.createDocument(getContentResolver(),parent,"application/zip",name);if(dest==null)throw new IOException("저장 파일 생성 실패: "+name);
        copyZip(src,dest,copied,totalBytes,"ZIP 다운로드 "+(i+1)+"/"+snapshot.size()+" · "+name);copied+=src.length();success++;
      }
      final int count=success;runOnUiThread(()->{showTransfer("다운로드 완료",100);toast(count+"개 ZIP 다운로드 완료");finishTransfer();});
    }catch(Exception e){final int count=success;runOnUiThread(()->{toast(count+"개 완료 · 다운로드 중 오류: "+e.getMessage());finishTransfer();});}}).start();
  }
  void toast(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
  @Override protected void onDestroy(){loadGeneration++;currentBook=null;currentZip=null;pageBitmap=null;bitmapPage=-1;pageTransitionRunning=false;clearPageCache();super.onDestroy();}
  @Override public void onBackPressed(){if(busy){toast("파일 전송 중입니다.");return;}if(selectionMode){exitSelection();return;}if(reading||currentBook!=null){home();return;}super.onBackPressed();}
}
