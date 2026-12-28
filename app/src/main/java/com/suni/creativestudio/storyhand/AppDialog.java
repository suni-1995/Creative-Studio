package com.suni.creativestudio.storyhand;

import android.app.AlertDialog;
import android.content.Context;
import android.content.DialogInterface;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.text.TextUtils;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewParent;
import android.view.Window;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.io.File;
import java.util.HashMap;

/**
 * v3.4.4: 네이티브 알림·확인·입력·종료·폴더 창을 순수 커스텀 카드(LinearLayout)로 그린다.
 * - Android 기본 AlertDialog 의 ButtonBarLayout 안에 숨은 Space(weight=1)가 있어
 *   POSITIVE/NEGATIVE 버튼에 weight=1 을 줘도 [빈 공간 | 취소 | 확인] 3등분이 되던 문제를 없앤다.
 * - AlertDialog 의 기본 버튼(긍정/부정/중립)을 전혀 쓰지 않고,
 *   AlertDialog.Builder 에 setView(customCard) 만 넣은 뒤 버튼 행·제목·본문·입력칸을
 *   모두 직접 만든 TextView/EditText 로 구성해 앱 글꼴(Typeface)을 직접 얹는다.
 * - 글꼴 로딩(SharedPreferences creative_studio_prefs › viewer_font › assets fonts/…)은
 *   MainActivity·ViewerFontActivity(문서/동영상 뷰어)가 모두 이 한 곳을 쓴다.
 */
final class AppDialog {
    private AppDialog() { }

    static final String PREFS = "creative_studio_prefs";
    static final String KEY_VIEWER_FONT = "viewer_font";
    static final String KEY_DARK = "dark_mode";

    private static final HashMap<String, Typeface> FONT_CACHE = new HashMap<>();

    /** 저장된 viewer_font 값을 읽어 실제 Typeface 를 돌려준다(앱 전체 단일 경로). */
    static Typeface typeface(Context c) {
        String key = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_VIEWER_FONT, "system");
        return typeface(c, key);
    }

    /** viewer_font 키 → Typeface. mono/light/condensed 는 assets 글꼴, serif/system 은 기기 한글 글꼴 파일. */
    static Typeface typeface(Context c, String key) {
        final String k = (key == null || key.isEmpty()) ? "system" : key;
        synchronized (FONT_CACHE) {
            Typeface cached = FONT_CACHE.get(k);
            if (cached != null) return cached;
        }
        String asset = null;
        switch (k) {
            case "mono": asset = "fonts/BMKkubulimTTF.ttf"; break;
            case "light": asset = "fonts/Cafe24Oneprettynight-v2.0.ttf"; break;
            case "condensed": asset = "fonts/HangeulNuriR.ttf"; break;
            default: break;
        }
        Typeface tf;
        try {
            tf = asset != null ? Typeface.createFromAsset(c.getAssets(), asset) : systemKoreanFont("serif".equals(k));
        } catch (Exception e) {
            android.util.Log.e("AppDialog", "Cannot load font " + k, e);
            try {
                tf = Typeface.create("serif".equals(k) ? "serif" : "sans-serif", Typeface.NORMAL);
            } catch (Exception ignored) {
                tf = Typeface.DEFAULT;
            }
        }
        synchronized (FONT_CACHE) { FONT_CACHE.put(k, tf); }
        return tf;
    }

    private static Typeface systemKoreanFont(boolean serif) {
        // Generic serif 는 한국어 글리프에서 기본 고딕으로 떨어질 수 있어 기기 글꼴 파일을 먼저 찾는다.
        String[] candidates = serif
            ? new String[]{"NotoSerifCJK-Regular.ttc", "NotoSerifCJKkr-Regular.otf", "NotoSerifKR-Regular.otf", "NotoSerifKR-Regular.ttf", "NotoSerifCJK-Regular.otf"}
            : new String[]{"NotoSansCJK-Regular.ttc", "NotoSansCJKkr-Regular.otf", "NotoSansKR-Regular.otf", "NotoSansKR-Regular.ttf"};
        for (String name : candidates) {
            File file = new File("/system/fonts", name);
            if (!file.isFile()) continue;
            try {
                if (name.endsWith(".ttc") && android.os.Build.VERSION.SDK_INT >= 26)
                    return new Typeface.Builder(file).setTtcIndex(1).build();
                if (!name.endsWith(".ttc")) return Typeface.createFromFile(file);
            } catch (Exception e) {
                android.util.Log.w("AppDialog", "System font " + name, e);
            }
        }
        return Typeface.create(serif ? "serif" : "sans-serif", Typeface.NORMAL);
    }

    static int dp(Context c, float value) {
        return Math.round(value * c.getResources().getDisplayMetrics().density);
    }

    /** 직접 만든 TextView 에 앱 글꼴을 그대로 얹는다. 굵기는 합성 굵게(FAKE_BOLD)로만 살린다. */
    static void applyTypeface(TextView t, Typeface tf, boolean bold) {
        if (t == null || tf == null) return;
        t.setTypeface(tf);
        int flags = t.getPaintFlags();
        if (bold) flags |= Paint.FAKE_BOLD_TEXT_FLAG;
        else flags &= ~Paint.FAKE_BOLD_TEXT_FLAG;
        t.setPaintFlags(flags);
    }

    static void applyTypefaceTree(View view, Typeface tf) {
        if (view == null || tf == null) return;
        if (view instanceof TextView) applyTypeface((TextView) view, tf, false);
        if (view instanceof ViewGroup) {
            ViewGroup g = (ViewGroup) view;
            for (int i = 0; i < g.getChildCount(); i++) applyTypefaceTree(g.getChildAt(i), tf);
        }
    }

    /** 카드 안 입력칸(EditText)을 창작소 입력칸 모양으로 맞춘다. */
    static void styleInput(EditText e, Context c, int text, int muted, int field, int fieldBorder) {
        if (e == null) return;
        e.setSingleLine(true);
        e.setTextColor(text);
        e.setHintTextColor(muted);
        e.setTextSize(15);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(field);
        bg.setCornerRadius(dp(c, 12));
        bg.setStroke(dp(c, 1), fieldBorder);
        e.setBackground(bg);
        e.setPadding(dp(c, 14), dp(c, 12), dp(c, 14), dp(c, 12));
        applyTypeface(e, typeface(c), false);
        try { e.setSelection(e.getText().length()); } catch (Exception ignored) { }
    }

    static CardBuilder card(Context context) { return new CardBuilder(context); }

    /** 순수 커스텀 카드 다이얼로그 빌더. 체이닝 후 show() 로 띄운다. */
    static final class CardBuilder {
        private final Context ctx;
        private CharSequence title;
        private CharSequence message;
        private int messageColor = 0; // 0 이면 테마 기본(muted)
        private float messageSize = 15f;
        private View content;
        private CharSequence[] items;
        private DialogInterface.OnClickListener itemsListener;
        private String positiveText, negativeText, neutralText;
        private DialogInterface.OnClickListener positiveListener, negativeListener, neutralListener;
        private boolean canceledOnTouchOutside = true;
        private Runnable cancelAction;

        CardBuilder(Context context) { ctx = context; }

        CardBuilder title(CharSequence t) { title = t; return this; }
        CardBuilder message(CharSequence m) { message = m; messageColor = 0; messageSize = 15f; return this; }
        CardBuilder message(CharSequence m, int color, float sizeSp) { message = m; messageColor = color; messageSize = sizeSp; return this; }
        CardBuilder view(View v) { content = v; return this; }
        CardBuilder items(CharSequence[] list, DialogInterface.OnClickListener l) { items = list; itemsListener = l; return this; }
        CardBuilder positive(String text, DialogInterface.OnClickListener l) { positiveText = text; positiveListener = l; return this; }
        CardBuilder negative(String text, DialogInterface.OnClickListener l) { negativeText = text; negativeListener = l; return this; }
        CardBuilder neutral(String text, DialogInterface.OnClickListener l) { neutralText = text; neutralListener = l; return this; }
        CardBuilder canceledOnTouchOutside(boolean v) { canceledOnTouchOutside = v; return this; }
        CardBuilder onCancel(Runnable r) { cancelAction = r; return this; }

        private boolean hasButtons() {
            return positiveText != null || negativeText != null || neutralText != null;
        }

        AlertDialog show() {
            final boolean dark = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_DARK, false);
            final int surface = Color.parseColor(dark ? "#1D1C22" : "#F4F1F6");
            final int field = Color.parseColor(dark ? "#2A2931" : "#FFFFFF");
            final int text = Color.parseColor(dark ? "#F2F1F5" : "#242328");
            final int muted = Color.parseColor(dark ? "#C5C1CA" : "#706B75");
            final int line = Color.parseColor(dark ? "#35333C" : "#E5E2DF");
            final int accent = Color.parseColor(dark ? "#786C94" : "#5D5870");
            final int accent2 = Color.parseColor(dark ? "#8A7CAE" : "#6D6691");
            final int secondary = Color.parseColor(dark ? "#292830" : "#EFEDE9");
            final int fieldBorder = Color.parseColor(dark ? "#3B3947" : "#D9D2E4");
            final Typeface tf = typeface(ctx);
            final AlertDialog[] ref = new AlertDialog[1];

            LinearLayout card = new LinearLayout(ctx);
            card.setOrientation(LinearLayout.VERTICAL);
            GradientDrawable cardBg = new GradientDrawable();
            cardBg.setColor(surface);
            cardBg.setCornerRadius(dp(ctx, 22));
            cardBg.setStroke(dp(ctx, 1), line);
            card.setBackground(cardBg);
            // 좌우 22dp 안쪽 여백 — 입력칸/본문/버튼 행의 좌우 끝이 정확히 같은 선에 선다.
            card.setPadding(dp(ctx, 22), dp(ctx, 22), dp(ctx, 22), dp(ctx, 18));

            boolean hasBody = message != null || content != null || items != null;
            boolean buttons = hasButtons();

            if (title != null) {
                TextView t = new TextView(ctx);
                t.setText(title);
                t.setTextColor(text);
                t.setTextSize(19);
                t.setIncludeFontPadding(false);
                applyTypeface(t, tf, true);
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
                lp.bottomMargin = dp(ctx, hasBody ? 12 : 18);
                card.addView(t, lp);
            }

            if (message != null && message.length() > 0) {
                TextView m = new TextView(ctx);
                m.setText(message);
                m.setTextColor(messageColor != 0 ? messageColor : muted);
                m.setTextSize(messageSize);
                m.setLineSpacing(0f, 1.25f);
                applyTypeface(m, tf, false);
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
                lp.bottomMargin = dp(ctx, (content != null || items != null || buttons) ? 14 : 0);
                card.addView(m, lp);
            }

            if (content != null) {
                if (content instanceof EditText) styleInput((EditText) content, ctx, text, muted, field, fieldBorder);
                else applyTypefaceTree(content, tf);
                ViewParent p = content.getParent();
                if (p instanceof ViewGroup) ((ViewGroup) p).removeView(content);
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
                lp.bottomMargin = dp(ctx, buttons ? 16 : 0);
                card.addView(content, lp);
            }

            if (items != null && items.length > 0) {
                final LinearLayout list = new LinearLayout(ctx);
                list.setOrientation(LinearLayout.VERTICAL);
                for (int i = 0; i < items.length; i++) {
                    final int idx = i;
                    TextView row = new TextView(ctx);
                    row.setText(items[i]);
                    row.setTextColor(text);
                    row.setTextSize(16);
                    row.setGravity(Gravity.CENTER_VERTICAL);
                    row.setSingleLine(true);
                    row.setEllipsize(TextUtils.TruncateAt.END);
                    row.setIncludeFontPadding(false);
                    row.setPadding(dp(ctx, 4), dp(ctx, 14), dp(ctx, 4), dp(ctx, 14));
                    applyTypeface(row, tf, false);
                    RippleDrawable ripple = new RippleDrawable(ColorStateList.valueOf(0x22000000), null, null);
                    row.setBackground(ripple);
                    row.setClickable(true);
                    row.setFocusable(true);
                    row.setOnClickListener(v -> {
                        if (itemsListener != null) itemsListener.onClick(ref[0], idx);
                        ref[0].dismiss();
                    });
                    list.addView(row, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
                    if (i < items.length - 1) {
                        View divider = new View(ctx);
                        divider.setBackgroundColor(line);
                        list.addView(divider, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(ctx, 1)));
                    }
                }
                ScrollView scroll = new ScrollView(ctx) {
                    @Override protected void onMeasure(int widthMeasureSpec, int heightMeasureSpec) {
                        int maxH = (int) (ctx.getResources().getDisplayMetrics().heightPixels * 0.55f);
                        super.onMeasure(widthMeasureSpec, MeasureSpec.makeMeasureSpec(maxH, MeasureSpec.AT_MOST));
                    }
                };
                scroll.setVerticalScrollBarEnabled(false);
                scroll.addView(list, new ScrollView.LayoutParams(ScrollView.LayoutParams.MATCH_PARENT, ScrollView.LayoutParams.WRAP_CONTENT));
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
                lp.bottomMargin = dp(ctx, buttons ? 16 : 0);
                card.addView(scroll, lp);
            }

            if (buttons) {
                // 하단 버튼 행 — 직접 만든 LinearLayout(HORIZONTAL). 2개면 정확히 5:5 풀폭.
                LinearLayout bar = new LinearLayout(ctx);
                bar.setOrientation(LinearLayout.HORIZONTAL);
                bar.setBaselineAligned(false);
                bar.setPadding(0, 0, 0, 0);
                int count = (neutralText != null ? 1 : 0) + (negativeText != null ? 1 : 0) + (positiveText != null ? 1 : 0);
                int seen = 0;
                if (neutralText != null) { bar.addView(makeButton(neutralText, false, DialogInterface.BUTTON_NEUTRAL, neutralListener, ref, tf, text, secondary, accent, accent2, line, count, seen)); seen++; }
                if (negativeText != null) { bar.addView(makeButton(negativeText, false, DialogInterface.BUTTON_NEGATIVE, negativeListener, ref, tf, text, secondary, accent, accent2, line, count, seen)); seen++; }
                if (positiveText != null) { bar.addView(makeButton(positiveText, true, DialogInterface.BUTTON_POSITIVE, positiveListener, ref, tf, text, secondary, accent, accent2, line, count, seen)); seen++; }
                LinearLayout.LayoutParams barLp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
                barLp.topMargin = dp(ctx, 16);
                card.addView(bar, barLp);
            }

            AlertDialog dialog = new AlertDialog.Builder(ctx).setView(card).create();
            ref[0] = dialog;
            dialog.setCanceledOnTouchOutside(canceledOnTouchOutside);
            dialog.setOnCancelListener(d -> { if (cancelAction != null) cancelAction.run(); });
            Window w = dialog.getWindow();
            DisplayMetrics dm = ctx.getResources().getDisplayMetrics();
            int width = Math.max(Math.min(dm.widthPixels - dp(ctx, 32), dp(ctx, 420)), dp(ctx, 240));
            if (w != null) {
                w.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
            }
            dialog.show();
            if (w != null) {
                w.setLayout(width, ViewGroup.LayoutParams.WRAP_CONTENT);
                View decor = w.getDecorView();
                if (decor != null) decor.setPadding(0, 0, 0, 0);
            }
            return dialog;
        }

        private TextView makeButton(String label, boolean primary, int which, DialogInterface.OnClickListener listener,
                                    AlertDialog[] ref, Typeface tf, int text, int secondary, int accent, int accent2, int line,
                                    int count, int seen) {
            TextView b = new TextView(ctx);
            b.setText(label);
            b.setGravity(Gravity.CENTER);
            b.setSingleLine(true);
            b.setAllCaps(false);
            b.setTextSize(15);
            b.setTextColor(primary ? Color.WHITE : text);
            b.setIncludeFontPadding(false);
            GradientDrawable bg = new GradientDrawable();
            if (primary) {
                bg.setColors(new int[]{accent2, accent});
                bg.setOrientation(GradientDrawable.Orientation.LEFT_RIGHT);
                bg.setStroke(dp(ctx, 1), accent2);
            } else {
                bg.setColor(secondary);
                bg.setStroke(dp(ctx, 1), line);
            }
            bg.setCornerRadius(dp(ctx, 12));
            int rippleColor = primary ? 0x33FFFFFF : 0x22000000;
            b.setBackground(new RippleDrawable(ColorStateList.valueOf(rippleColor), bg, null));
            applyTypeface(b, tf, true);
            b.setClickable(true);
            b.setFocusable(true);
            b.setOnClickListener(v -> {
                try {
                    if (listener != null) listener.onClick(ref[0], which);
                } finally {
                    if (ref[0] != null && ref[0].isShowing()) ref[0].dismiss();
                }
            });
            // 정확히 5:5 — width 0, height 44dp, weight 1. 버튼 사이 8dp(왼쪽 rightMargin 4dp + 오른쪽 leftMargin 4dp).
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(ctx, 44), 1f);
            int leftMargin = seen == 0 ? 0 : dp(ctx, 4);
            int rightMargin = seen == count - 1 ? 0 : dp(ctx, 4);
            lp.setMargins(leftMargin, 0, rightMargin, 0);
            b.setLayoutParams(lp);
            return b;
        }
    }
}
