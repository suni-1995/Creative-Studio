package com.suni.creativestudio.storyhand;

import android.app.Activity;
import android.graphics.Typeface;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.TextPaint;
import android.text.style.MetricAffectingSpan;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;
import android.widget.PopupMenu;
import android.view.Menu;

public class ViewerFontActivity extends Activity {
    private Typeface viewerFont;
    private final java.util.WeakHashMap<TextView,Typeface> appliedFonts=new java.util.WeakHashMap<>();

    /** 문서/동영상 뷰어도 MainActivity 와 같은 viewer_font 경로(AppDialog.typeface)로 글꼴을 읽는다. */
    private Typeface normalFont(){
        if(viewerFont!=null)return viewerFont;
        String key=getIntent().getStringExtra("viewer_font");
        if(key==null)key=getSharedPreferences(AppDialog.PREFS,MODE_PRIVATE).getString(AppDialog.KEY_VIEWER_FONT,"system");
        viewerFont=AppDialog.typeface(this,key);
        return viewerFont;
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

    /** v3.4.4: 모든 뷰어 다이얼로그는 AlertDialog 기본 버튼 바 대신 순수 커스텀 카드(AppDialog)로 띄운다. */
    protected AppDialog.CardBuilder fontDialog(){
        return AppDialog.card(this);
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
