package com.suni.creativestudio.storyhand;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Button;

/** Independent drawing studio entry shell; engine and storage are not connected yet. */
public class DrawingStudioActivity extends Activity {
    private LinearLayout content;
    private TextView heading;
    private Button[] tabs;
    private int bg, card, ink, muted, line, accent;
    private int selected = 0;
    private final String[] titles = {"홈", "저장", "작업실", "백업 및 삭제"};

    private int dp(float n) { return Math.round(n * getResources().getDisplayMetrics().density); }
    private GradientDrawable surface(int color, int border, int radius) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(color); d.setCornerRadius(dp(radius));
        if (border != 0) d.setStroke(dp(1), border);
        return d;
    }
    private TextView text(String value, int size, int color) {
        TextView t = new TextView(this); t.setText(value); t.setTextSize(size); t.setTextColor(color);
        return t;
    }
    private Button button(String value) {
        Button b = new Button(this); b.setText(value); b.setAllCaps(false); b.setTextSize(13);
        b.setTextColor(ink); b.setPadding(dp(10), dp(8), dp(10), dp(8));
        b.setBackground(surface(card,line,12)); return b;
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        boolean dark = getIntent().getBooleanExtra("dark_mode", true);
        bg=Color.parseColor(dark?"#17171B":"#F5F4F2");
        card=Color.parseColor(dark?"#212126":"#FFFFFF");
        ink=Color.parseColor(dark?"#F2F1F5":"#242328");
        muted=Color.parseColor(dark?"#A6A2AD":"#77737D");
        line=Color.parseColor(dark?"#36343E":"#E5E2DF");
        accent=Color.parseColor(dark?"#615675":"#625374");
        getWindow().setStatusBarColor(bg); getWindow().setNavigationBarColor(bg);
        getWindow().getDecorView().setSystemUiVisibility(dark?0:View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | (android.os.Build.VERSION.SDK_INT>=26?View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR:0));
        LinearLayout root = new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(bg);
        root.setOnApplyWindowInsetsListener((v,insets)->{
            if(android.os.Build.VERSION.SDK_INT>=30){
                android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
            }else v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
            return insets;
        });
        setContentView(root); root.requestApplyInsets();
        LinearLayout header=new LinearLayout(this); header.setGravity(Gravity.CENTER_VERTICAL);
        header.setPadding(dp(16),dp(12),dp(16),dp(10));
        heading=text("그림 작업실",20,ink); heading.setTypeface(null,Typeface.BOLD);
        header.addView(heading,new LinearLayout.LayoutParams(0,-2,1));
        Button back=button("프로젝트 홈"); back.setOnClickListener(v->finish()); header.addView(back);
        root.addView(header);
        content=new LinearLayout(this); content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(dp(16),dp(16),dp(16),dp(16));
        root.addView(content,new LinearLayout.LayoutParams(-1,0,1));
        LinearLayout nav=new LinearLayout(this); nav.setPadding(dp(8),dp(8),dp(8),dp(8)); nav.setBackgroundColor(card);
        tabs=new Button[titles.length];
        for(int i=0;i<titles.length;i++){final int tab=i; Button b=button(titles[i]); tabs[i]=b;
            b.setTextSize(12); b.setMinWidth(0); b.setMinimumWidth(0); b.setPadding(dp(2),dp(7),dp(2),dp(7));
            LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,dp(52),1); lp.setMargins(dp(2),0,dp(2),0);
            nav.addView(b,lp); b.setOnClickListener(v->show(tab));}
        root.addView(nav);
        show(state==null?0:state.getInt("selected",0));
    }
    private void show(int tab) {
        selected=Math.max(0,Math.min(titles.length-1,tab));
        content.removeAllViews();
        heading.setText(selected==0?"그림 작업실":titles[selected]);
        for(int i=0;i<tabs.length;i++){tabs[i].setBackground(surface(i==selected?accent:card,i==selected?0:line,12));tabs[i].setTextColor(i==selected?Color.WHITE:muted);tabs[i].setSelected(i==selected);}
        TextView label=text(selected==0?"독립 그림 작업실":titles[selected],18,ink);
        label.setTypeface(null,Typeface.BOLD);
        content.addView(label);
        TextView note=text(selected==0?"그림 엔진과 전용 저장소 연결 전입니다. 기존 창작소 데이터와 별도로 개발합니다.":selected==1?"작품 저장 기능은 아직 연결되지 않았습니다.":selected==2?"그림 엔진은 아직 연결되지 않았습니다.":"그림 전용 백업 및 휴지통은 아직 연결되지 않았습니다.",14,muted);
        note.setPadding(0,dp(12),0,0); content.addView(note);
    }
    @Override protected void onSaveInstanceState(Bundle out){out.putInt("selected",selected);super.onSaveInstanceState(out);}
    @Override public void onBackPressed(){if(selected!=0)show(0);else finish();}
}
