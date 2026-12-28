package com.suni.creativestudio.storyhand;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.TextPaint;
import android.text.style.MetricAffectingSpan;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.PopupMenu;
import android.view.Menu;

public class ViewerFontActivity extends Activity {
    private Typeface viewerFont;
    private final java.util.WeakHashMap<TextView,Typeface> appliedFonts=new java.util.WeakHashMap<>();
    private Typeface normalFont() {
        if(viewerFont!=null)return viewerFont;
        String key=getIntent().getStringExtra("viewer_font");
        if(key==null)key=getSharedPreferences("creative_studio_prefs",MODE_PRIVATE).getString("viewer_font","system");
        String asset=null;
        switch(key){
            case "mono": asset="fonts/BMKkubulimTTF.ttf";break;
            case "light": asset="fonts/Cafe24Oneprettynight-v2.0.ttf";break;
            case "condensed": asset="fonts/HangeulNuriR.ttf";break;
        }
        try { viewerFont=asset!=null?Typeface.createFromAsset(getAssets(),asset):systemKoreanFont("serif".equals(key)); }
        catch(Exception e){android.util.Log.e("ViewerFont","Cannot load "+key,e);viewerFont=Typeface.DEFAULT;}
        return viewerFont;
    }
    private Typeface systemKoreanFont(boolean serif){
        // Generic serif can fall back to the same Korean sans glyphs on Android.
        String[] candidates=serif
            ? new String[]{"NotoSerifCJK-Regular.ttc","NotoSerifCJKkr-Regular.otf","NotoSerifKR-Regular.otf","NotoSerifKR-Regular.ttf","NotoSerifCJK-Regular.otf"}
            : new String[]{"NotoSansCJK-Regular.ttc","NotoSansCJKkr-Regular.otf","NotoSansKR-Regular.otf","NotoSansKR-Regular.ttf"};
        for(String name:candidates){
            java.io.File file=new java.io.File("/system/fonts",name);
            if(!file.isFile())continue;
            try{
                if(name.endsWith(".ttc") && android.os.Build.VERSION.SDK_INT>=26)
                    return new Typeface.Builder(file).setTtcIndex(1).build();
                if(!name.endsWith(".ttc"))return Typeface.createFromFile(file);
            }catch(Exception e){android.util.Log.w("ViewerFont","System font "+name,e);}
        }
        return Typeface.create(serif?"serif":"sans-serif",Typeface.NORMAL);
    }
    private void applyFont(View view){
        if(view instanceof TextView){
            TextView t=(TextView)view;
            int style=t.getTypeface()==null?Typeface.NORMAL:t.getTypeface().getStyle();
            Typeface base=normalFont();
            if(appliedFonts.get(t)!=base){
                // v3.4.3: setTypeface(tf, style)는 Typeface.create(tf, style)를 거쳐 createFromAsset 글꼴을
                // 기본 글꼴로 되돌린다(굵은 제목 등). 글꼴은 그대로 얹고 굵기만 합성 굵게로 살린다.
                t.setTypeface(base);
                boolean wantBold=(style&Typeface.BOLD)!=0||(t.getPaintFlags()&android.graphics.Paint.FAKE_BOLD_TEXT_FLAG)!=0;
                int flags=t.getPaintFlags();
                if(wantBold)flags|=android.graphics.Paint.FAKE_BOLD_TEXT_FLAG;
                else flags&=~android.graphics.Paint.FAKE_BOLD_TEXT_FLAG;
                t.setPaintFlags(flags);
                appliedFonts.put(t,base);
            }
        }
        if(view instanceof ViewGroup){ViewGroup g=(ViewGroup)view;for(int i=0;i<g.getChildCount();i++)applyFont(g.getChildAt(i));}
    }
    protected void refreshViewerFont(){View root=findViewById(android.R.id.content);if(root!=null)applyFont(root);}
    @Override public void setContentView(View view){super.setContentView(view);applyFont(view);view.post(()->applyFont(view));}
    @Override public void onContentChanged(){
        super.onContentChanged();
        View root=findViewById(android.R.id.content);
        if(root!=null){applyFont(root);root.getViewTreeObserver().addOnGlobalLayoutListener(()->applyFont(root));}
    }
    private int dp(float value){ return Math.round(value * getResources().getDisplayMetrics().density); }
    private void styleDialogButton(android.widget.Button button,int fill,int ink,int line){
        if(button==null)return;
        GradientDrawable bg=new GradientDrawable();
        bg.setColor(fill);bg.setCornerRadius(dp(12));bg.setStroke(dp(1),line);
        button.setBackground(bg);button.setTextColor(ink);button.setAllCaps(false);
        button.setMinHeight(dp(44));button.setPadding(dp(16),0,dp(16),0);
    }
    /** v3.4.3: 하단 버튼 바 — 2개 버튼을 5:5 균등 폭 · 사이 8dp · 높이 44dp · 같은 모서리로 정렬. */
    private void layoutViewerDialogButtons(AlertDialog dialog){
        if(dialog==null)return;
        android.widget.Button pos=dialog.getButton(AlertDialog.BUTTON_POSITIVE);
        android.widget.Button neg=dialog.getButton(AlertDialog.BUTTON_NEGATIVE);
        android.widget.Button neu=dialog.getButton(AlertDialog.BUTTON_NEUTRAL);
        android.widget.Button anchor=pos!=null?pos:(neg!=null?neg:neu);
        if(anchor==null)return;
        android.view.ViewParent vp=anchor.getParent();
        if(!(vp instanceof LinearLayout))return;
        LinearLayout bar=(LinearLayout)vp;
        bar.setPadding(dp(18),dp(6),dp(18),dp(16));
        boolean vertical=bar.getOrientation()==LinearLayout.VERTICAL;
        int gap=dp(4); // 양쪽 4dp씩 = 버튼 사이 8dp
        int count=0;
        for(int i=0;i<bar.getChildCount();i++)if(bar.getChildAt(i) instanceof android.widget.Button)count++;
        if(count==0)return;
        int seen=0;
        for(int i=0;i<bar.getChildCount();i++){
            android.view.View child=bar.getChildAt(i);
            if(!(child instanceof android.widget.Button))continue;
            android.widget.Button b=(android.widget.Button)child;
            int marginStart=seen==0?0:gap;
            int marginEnd=seen==count-1?0:gap;
            b.setAllCaps(false);b.setSingleLine(true);b.setMinWidth(0);b.setMinimumWidth(0);
            if(vertical){
                LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT,dp(44));
                lp.setMargins(0,marginStart,0,marginEnd);b.setLayoutParams(lp);
            }else{
                LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,dp(44),1f);
                lp.setMargins(marginStart,0,marginEnd,0);b.setLayoutParams(lp);
            }
            seen++;
        }
    }
    private void tintDialogViews(View view,int ink,int sub,int field,int fieldBorder){
        if(view==null)return;
        if(view instanceof android.widget.EditText){
            android.widget.EditText e=(android.widget.EditText)view;
            e.setTextColor(ink);e.setHintTextColor(sub);e.setTextSize(15);
            GradientDrawable bg=new GradientDrawable();bg.setColor(field);bg.setCornerRadius(dp(11));bg.setStroke(dp(1),fieldBorder);
            e.setBackground(bg);e.setPadding(dp(13),dp(11),dp(13),dp(11));
        }else if(view instanceof android.widget.Button){
            /* 버튼은 styleDialogButton 에서 색을 지정한다. */
        }else if(view instanceof TextView){
            ((TextView)view).setTextColor(ink);
        }
        if(view instanceof ViewGroup){
            ViewGroup group=(ViewGroup)view;
            for(int i=0;i<group.getChildCount();i++)tintDialogViews(group.getChildAt(i),ink,sub,field,fieldBorder);
        }
    }
    private void styleViewerDialog(AlertDialog dialog){
        if(dialog==null)return;
        boolean dark=getSharedPreferences("creative_studio_prefs",MODE_PRIVATE).getBoolean("dark_mode",false);
        int surface=Color.parseColor(dark?"#1D1C22":"#F4F1F6");
        int field=Color.parseColor(dark?"#2A2931":"#FFFFFF");
        int text=Color.parseColor(dark?"#F2F1F5":"#242328");
        int muted=Color.parseColor(dark?"#C5C1CA":"#706B75");
        int line=Color.parseColor(dark?"#35333C":"#E5E2DF");
        int accent=Color.parseColor(dark?"#786C94":"#5D5870");
        int secondary=Color.parseColor(dark?"#292830":"#EFEDE9");
        int fieldBorder=Color.parseColor(dark?"#3B3947":"#D9D2E4");
        try{
            if(dialog.getWindow()!=null){
                GradientDrawable bg=new GradientDrawable();
                bg.setColor(surface);bg.setCornerRadius(dp(22));bg.setStroke(dp(1),line);
                dialog.getWindow().setBackgroundDrawable(bg);
                dialog.getWindow().getDecorView().setPadding(dp(8),dp(4),dp(8),dp(6));
            }
        }catch(Exception ignored){ }
        View decor=dialog.getWindow()!=null?dialog.getWindow().getDecorView():null;
        if(decor!=null)tintDialogViews(decor,text,muted,field,fieldBorder);
        int titleId=getResources().getIdentifier("alertTitle","id","android");
        TextView title=titleId!=0?dialog.findViewById(titleId):null;
        if(title!=null){title.setTextColor(text);title.setTextSize(19);}
        TextView msg=dialog.findViewById(android.R.id.message);
        if(msg!=null){msg.setTextColor(muted);msg.setTextSize(15);msg.setLineSpacing(0f,1.2f);}
        styleDialogButton(dialog.getButton(AlertDialog.BUTTON_POSITIVE),accent,Color.WHITE,line);
        styleDialogButton(dialog.getButton(AlertDialog.BUTTON_NEGATIVE),secondary,text,line);
        styleDialogButton(dialog.getButton(AlertDialog.BUTTON_NEUTRAL),secondary,text,line);
        layoutViewerDialogButtons(dialog);
        // 색·배경을 입힌 뒤 앱 글꼴을 한 번 더 확실히 씌운다(제목·버튼의 굵은 글꼴 포함).
        if(decor!=null)applyFont(decor);
    }
    protected AlertDialog.Builder fontDialog(){
        return new AlertDialog.Builder(this){
            @Override public AlertDialog show(){
                AlertDialog dialog=super.show();
                if(dialog.getWindow()!=null){View decor=dialog.getWindow().getDecorView();applyFont(decor);decor.getViewTreeObserver().addOnGlobalLayoutListener(()->applyFont(decor));}
                styleViewerDialog(dialog);
                return dialog;
            }
        };
    }
    protected void showFontMenu(PopupMenu popup){
        Menu menu=popup.getMenu();
        for(int i=0;i<menu.size();i++){
            android.view.MenuItem item=menu.getItem(i);
            SpannableString title=new SpannableString(item.getTitle());
            title.setSpan(new MetricAffectingSpan(){
                @Override public void updateDrawState(TextPaint p){p.setTypeface(normalFont());}
                @Override public void updateMeasureState(TextPaint p){p.setTypeface(normalFont());}
            },0,title.length(),Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            item.setTitle(title);
        }
        popup.show();
    }
}
