package com.suni.creativestudio.storyhand;

import android.view.MotionEvent;
import android.view.View;
import android.webkit.JavascriptInterface;
import org.json.JSONArray;
import java.util.ArrayList;

/** Bounded historical stylus samples; never intercept WebView's normal event routing. */
public final class DrawingPenInput implements View.OnTouchListener {
    private static final int LIMIT=96;
    private final ArrayList<Sample> samples=new ArrayList<>();
    private int pen=-1;
    private long downTime;
    private static final class Sample {
        final float x,y,p; final long t;
        Sample(float x,float y,float p,long t){this.x=x;this.y=y;this.p=p;this.t=t;}
    }
    private void add(float x,float y,float p,long t){
        if(!Float.isFinite(x)||!Float.isFinite(y)||!Float.isFinite(p))return;
        Sample last=samples.isEmpty()?null:samples.get(samples.size()-1);
        if(last!=null&&(t<last.t||(t==last.t&&x==last.x&&y==last.y&&p==last.p)))return;
        samples.add(new Sample(x,y,Math.max(0,Math.min(1,p)),t));
        if(samples.size()>LIMIT)samples.remove(0);
    }
    @Override public synchronized boolean onTouch(View v,MotionEvent e){
        int a=e.getActionMasked(),i=e.getActionIndex();
        if(a==MotionEvent.ACTION_CANCEL){samples.clear();pen=-1;return false;}
        if(a==MotionEvent.ACTION_DOWN||a==MotionEvent.ACTION_POINTER_DOWN){
            int tool=e.getToolType(i);
            if(tool==MotionEvent.TOOL_TYPE_STYLUS||tool==MotionEvent.TOOL_TYPE_ERASER){
                samples.clear();pen=e.getPointerId(i);downTime=e.getEventTime();
                v.requestUnbufferedDispatch(e);
            }
        }
        int idx=e.findPointerIndex(pen);
        if(idx<0)return false;
        if(a==MotionEvent.ACTION_MOVE){
            for(int h=0;h<e.getHistorySize();h++)add(e.getHistoricalX(idx,h),e.getHistoricalY(idx,h),e.getHistoricalPressure(idx,h),e.getHistoricalEventTime(h));
            add(e.getX(idx),e.getY(idx),e.getPressure(idx),e.getEventTime());
        }
        if((a==MotionEvent.ACTION_UP||a==MotionEvent.ACTION_POINTER_UP)&&e.getPointerId(i)==pen)pen=-1;
        return false;
    }
    @JavascriptInterface public synchronized String take(double x,double y,double scale,double elapsed){
        if(!Double.isFinite(scale)||scale<=0||!Double.isFinite(elapsed)||elapsed<0||elapsed>3600000)return "[]";
        int match=-1;double best=Double.MAX_VALUE;
        // Match the WebView event endpoint and relative stroke clock, never consume future events.
        for(int i=0;i<samples.size();i++){
            Sample s=samples.get(i);
            double d=Math.hypot(s.x/scale-x,s.y/scale-y),dt=Math.abs(s.t-downTime-elapsed);
            if(d<=3.0&&dt<=32){double score=d+dt*0.08;if(score<=best){match=i;best=score;}}
        }
        if(match<0)return "[]";
        JSONArray result=new JSONArray();long end=samples.get(match).t;
        for(int i=0;i<=match;i++){
            Sample s=samples.get(i);
            if(end-s.t>100)continue;
            try{result.put(new JSONArray().put(s.x/scale).put(s.y/scale).put(s.p).put(s.t-end));}catch(Exception ignored){}
        }
        samples.subList(0,match+1).clear();
        return result.toString();
    }
}
