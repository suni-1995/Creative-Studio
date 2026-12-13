package com.suni.creativestudio.storyhand;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.AtomicFile;
import android.util.Base64;
import android.util.Xml;
import android.webkit.JavascriptInterface;
import org.json.*;
import org.xmlpull.v1.XmlPullParser;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.zip.*;

/** Native-only drawing catalog. Atomic catalog swaps reference immutable ORA files. */
public final class DrawingStore {
    private static final long MAX_ORA=512L*1024*1024;
    private static final long MAX_JSON=16L*1024*1024;
    private final File root, files, staging;
    private final AtomicFile catalog;
    private final Map<String,File> pending=new HashMap<>();
    private JSONObject state;
    DrawingStore(Context context) throws Exception {
        root=new File(context.getFilesDir(),"drawing-studio-v2");files=new File(root,"artworks");staging=new File(root,"staging");
        if(!files.mkdirs()&&!files.isDirectory()||!staging.mkdirs()&&!staging.isDirectory())throw new IOException("Cannot create drawing storage");
        catalog=new AtomicFile(new File(root,"catalog.json"));
        if(catalog.getBaseFile().exists()||new File(root,"catalog.json.bak").exists()){
            try(InputStream in=catalog.openRead()){state=new JSONObject(new String(bytes(in,MAX_JSON),StandardCharsets.UTF_8));}
            if(state.getInt("version")!=2)throw new IOException("Unsupported drawing catalog");
            state.getJSONObject("records");state.getJSONArray("folders");
        }else{state=new JSONObject().put("version",2).put("records",new JSONObject()).put("folders",new JSONArray()).put("migrated",false);commit(state);}
        cleanup();
    }
    private static String uid(){return UUID.randomUUID().toString();}
    private static void id(String s) throws IOException {if(s==null||!s.matches("[0-9a-fA-F-]{36}"))throw new IOException("Invalid drawing ID");}
    private static long copy(InputStream in,OutputStream out,long limit) throws IOException {
        byte[] buf=new byte[65536];long total=0;int n;while((n=in.read(buf))!=-1){total+=n;if(total>limit)throw new IOException("File exceeds permitted size");out.write(buf,0,n);}return total;
    }
    private static byte[] bytes(InputStream in,long max) throws IOException {ByteArrayOutputStream out=new ByteArrayOutputStream();copy(in,out,max);return out.toByteArray();}
    private JSONObject cloneState()throws Exception{return new JSONObject(state.toString());}
    private void commit(JSONObject next)throws Exception{
        FileOutputStream out=catalog.startWrite();try{out.write(next.toString().getBytes(StandardCharsets.UTF_8));catalog.finishWrite(out);state=next;}catch(Exception e){catalog.failWrite(out);throw e;}
    }
    private JSONObject records(){return state.optJSONObject("records");}
    private JSONObject record(String k)throws Exception{id(k);return records().getJSONObject(k);}
    private File file(JSONObject m)throws Exception{String n=m.getString("file");if(!n.matches("[0-9a-fA-F-]{36}\\.ora"))throw new IOException("Invalid file name");return new File(files,n);}
    private static JSONObject publicMeta(JSONObject m)throws Exception{JSONObject x=new JSONObject(m.toString());x.remove("file");return x;}
    private void cleanup()throws Exception{
        Set<String> used=new HashSet<>();Iterator<String> keys=records().keys();while(keys.hasNext())used.add(file(records().getJSONObject(keys.next())).getName());
        File[] all=files.listFiles();if(all!=null)for(File f:all)if(f.isFile()&&!used.contains(f.getName()))f.delete();
        all=staging.listFiles();if(all!=null)for(File f:all)if(f.isFile()&&!pending.containsValue(f))f.delete();
    }
    private static String ok(Object value){try{return new JSONObject().put("ok",true).put("value",value==null?JSONObject.NULL:value).toString();}catch(Exception e){return "{\"ok\":false}";}}
    private static String fail(Exception e){try{return new JSONObject().put("ok",false).put("error",String.valueOf(e.getMessage())).toString();}catch(Exception ignored){return "{\"ok\":false}";}}
    private static JSONObject normalize(JSONObject m)throws Exception{
        String key=m.getString("id");id(key);
        String name=m.getString("name").trim();if(name.isEmpty()||name.length()>100)throw new IOException("Invalid artwork name");
        int dpi=m.getInt("dpi"),w=m.getInt("w"),h=m.getInt("h");
        if(dpi!=72&&dpi!=150&&dpi!=200&&dpi!=250)throw new IOException("Invalid DPI");
        int a=(int)Math.round(210.0/25.4*dpi),b=(int)Math.round(297.0/25.4*dpi);
        if(!((w==a&&h==b)||(w==b&&h==a)))throw new IOException("Invalid A4 dimensions");
        String folder=m.optString("folder","");if(folder.length()>100)throw new IOException("Invalid folder");
        return new JSONObject().put("id",key).put("name",name).put("w",w).put("h",h).put("dpi",dpi)
            .put("folder",folder).put("updated",m.optLong("updated",System.currentTimeMillis()))
            .put("deleted",m.optLong("deleted",0)).put("size",m.optLong("size",0));
    }
    private static void validateOra(File f,JSONObject m)throws Exception{
        if(f.length()<=0||f.length()>MAX_ORA)throw new IOException("Invalid ORA size");
        try(ZipFile z=new ZipFile(f)){
            ZipEntry stack=z.getEntry("stack.xml"),merged=z.getEntry("mergedimage.png");
            if(stack==null||merged==null||stack.getSize()>MAX_JSON)throw new IOException("Invalid ORA contents");
            long total=0;int count=0;Enumeration<? extends ZipEntry> es=z.entries();Set<String> names=new HashSet<>();
            while(es.hasMoreElements()){ZipEntry e=es.nextElement();String n=e.getName();if(++count>20000||!names.add(n)||n.startsWith("/")||n.contains("\\")||Arrays.asList(n.split("/")).contains("..")||e.getSize()<0||e.getSize()>MAX_ORA||(total+=e.getSize())>2L*1024*1024*1024)throw new IOException("Unsafe ORA entry");}
            try(InputStream in=z.getInputStream(stack)){XmlPullParser parser=Xml.newPullParser();parser.setFeature(XmlPullParser.FEATURE_PROCESS_DOCDECL,false);parser.setInput(new ByteArrayInputStream(bytes(in,MAX_JSON)),"UTF-8");while(parser.next()!=XmlPullParser.START_TAG){if(parser.getEventType()==XmlPullParser.END_DOCUMENT)throw new IOException("Missing image");}
                if(!"image".equals(parser.getName())||Integer.parseInt(parser.getAttributeValue(null,"w"))!=m.getInt("w")||Integer.parseInt(parser.getAttributeValue(null,"h"))!=m.getInt("h"))throw new IOException("ORA canvas size mismatch");
                while(parser.next()!=XmlPullParser.END_DOCUMENT){if(parser.getEventType()==XmlPullParser.START_TAG&&"layer".equals(parser.getName())){String src=parser.getAttributeValue(null,"src");if(src==null||z.getEntry(src)==null)throw new IOException("Missing ORA layer");}}
            }
        }
    }
    @JavascriptInterface public synchronized String list(){try{JSONArray a=new JSONArray();Iterator<String> it=records().keys();while(it.hasNext())a.put(publicMeta(records().getJSONObject(it.next())));return ok(new JSONObject().put("records",a).put("folders",state.getJSONArray("folders")).put("migrated",state.optBoolean("migrated")));}catch(Exception e){return fail(e);}}
    @JavascriptInterface public synchronized String begin(){try{String token=uid();File f=new File(staging,token+".part");if(!f.createNewFile())throw new IOException("Cannot create staging file");pending.put(token,f);return ok(token);}catch(Exception e){return fail(e);}}
    @JavascriptInterface public synchronized String append(String token,String base64){try{File f=pending.get(token);if(f==null||base64.length()>400000)throw new IOException("Invalid transfer");byte[] b=Base64.decode(base64,Base64.DEFAULT);if(f.length()+b.length>MAX_ORA)throw new IOException("ORA exceeds 512 MB");try(FileOutputStream out=new FileOutputStream(f,true)){out.write(b);}return ok(true);}catch(Exception e){return fail(e);}}
    @JavascriptInterface public synchronized String cancel(String token){File f=pending.remove(token);if(f!=null)f.delete();return ok(true);}
    @JavascriptInterface public synchronized String finish(String token,String raw){File tmp=pending.remove(token),dest=null;try{
        if(tmp==null)throw new IOException("No pending drawing");JSONObject m=normalize(new JSONObject(raw));String key=m.getString("id");
        JSONObject previous=records().optJSONObject(key);if(previous!=null){m.put("name",previous.getString("name")).put("folder",previous.optString("folder")).put("deleted",previous.optLong("deleted"));if(m.getLong("deleted")!=0)throw new IOException("Drawing is in trash");}
        validateOra(tmp,m);try(FileOutputStream out=new FileOutputStream(tmp,true)){out.getFD().sync();}
        dest=new File(files,uid()+".ora");if(!tmp.renameTo(dest))throw new IOException("Cannot commit drawing");
        m.put("file",dest.getName()).put("size",dest.length()).put("updated",System.currentTimeMillis());
        JSONObject next=cloneState();next.getJSONObject("records").put(key,m);commit(next);dest=null;
        if(previous!=null)file(previous).delete();return ok(publicMeta(m));
    }catch(Exception e){if(tmp!=null)tmp.delete();if(dest!=null)dest.delete();return fail(e);}}
    @JavascriptInterface public synchronized String metadata(String key){try{return ok(publicMeta(record(key)));}catch(Exception e){return fail(e);}}
    @JavascriptInterface public synchronized String migrated(){try{JSONObject n=cloneState();n.put("migrated",true);commit(n);return ok(true);}catch(Exception e){return fail(e);}}
    @JavascriptInterface public synchronized String folder(String name){try{
        name=name.trim();if(name.isEmpty()||name.length()>100)throw new IOException("Invalid folder name");JSONObject n=cloneState();JSONArray a=n.getJSONArray("folders");for(int i=0;i<a.length();i++)if(a.getString(i).equals(name))return ok(true);a.put(name);commit(n);return ok(true);
    }catch(Exception e){return fail(e);}}
    @JavascriptInterface public synchronized String change(String key,String action,String value){try{
        JSONObject old=record(key),n=cloneState(),r=n.getJSONObject("records"),m=r.getJSONObject(key);
        switch(action){
        case "rename":m.put("name",value.trim());normalize(m);break;
        case "move":if(!value.isEmpty()){boolean found=false;JSONArray a=n.getJSONArray("folders");for(int i=0;i<a.length();i++)found|=value.equals(a.getString(i));if(!found)throw new IOException("Folder not found");}m.put("folder",value);break;
        case "trash":m.put("deleted",System.currentTimeMillis());break;
        case "restore":m.put("deleted",0);break;
        case "purge":if(m.optLong("deleted")==0)throw new IOException("Move to trash first");r.remove(key);break;
        default:throw new IOException("Unsupported operation");}
        commit(n);if("purge".equals(action))file(old).delete();return ok(true);
    }catch(Exception e){return fail(e);}}
    @JavascriptInterface public synchronized String duplicate(String key){File dest=null;try{
        JSONObject m=new JSONObject(record(key).toString());if(m.optLong("deleted")!=0)throw new IOException("Drawing is in trash");
        dest=new File(files,uid()+".ora");try(InputStream in=new FileInputStream(file(m));FileOutputStream out=new FileOutputStream(dest)){copy(in,out,MAX_ORA);out.getFD().sync();}
        String newId=uid(),name=m.getString("name");m.put("id",newId).put("name",name.substring(0,Math.min(95,name.length()))+" 복사본").put("file",dest.getName()).put("updated",System.currentTimeMillis());
        JSONObject n=cloneState();n.getJSONObject("records").put(newId,m);commit(n);dest=null;return ok(publicMeta(m));
    }catch(Exception e){if(dest!=null)dest.delete();return fail(e);}}
    synchronized InputStream open(String key,boolean thumb)throws Exception{
        File f=file(record(key));if(!thumb)return new FileInputStream(f);
        try(ZipFile z=new ZipFile(f)){ZipEntry e=z.getEntry("Thumbnails/thumbnail.png");if(e==null)throw new IOException("No thumbnail");try(InputStream in=z.getInputStream(e)){return new ByteArrayInputStream(bytes(in,2L*1024*1024));}}
    }
    private static void entry(ZipOutputStream zip,String name,byte[] data)throws IOException{zip.putNextEntry(new ZipEntry(name));zip.write(data);zip.closeEntry();}
    synchronized void backup(OutputStream output)throws Exception{
        try(ZipOutputStream zip=new ZipOutputStream(output)){zip.setLevel(0);
            JSONObject manifest=new JSONObject().put("format","creative-drawing-backup").put("version",1).put("folders",state.getJSONArray("folders"));
            JSONArray a=new JSONArray();Iterator<String> it=records().keys();while(it.hasNext())a.put(publicMeta(records().getJSONObject(it.next())));manifest.put("records",a);
            entry(zip,"manifest.json",manifest.toString().getBytes(StandardCharsets.UTF_8));
            for(int i=0;i<a.length();i++){String key=a.getJSONObject(i).getString("id");zip.putNextEntry(new ZipEntry("artworks/"+key+".ora"));try(InputStream in=new FileInputStream(file(record(key)))){copy(in,zip,MAX_ORA);}zip.closeEntry();}
        }
    }
    synchronized int restore(InputStream input)throws Exception{
        Map<String,File> incoming=new HashMap<>();List<File> installed=new ArrayList<>();boolean done=false;
        try{
            JSONObject manifest=null;Set<String> seen=new HashSet<>();
            try(ZipInputStream z=new ZipInputStream(input)){ZipEntry e;int count=0;while((e=z.getNextEntry())!=null){
                String n=e.getName();if(++count>10001||!seen.add(n))throw new IOException("Invalid backup entries");
                if("manifest.json".equals(n))manifest=new JSONObject(new String(bytes(z,MAX_JSON),StandardCharsets.UTF_8));
                else if(n.matches("artworks/[0-9a-fA-F-]{36}\\.ora")){String key=n.substring(9,n.length()-4);id(key);File f=new File(staging,uid()+".restore");incoming.put(key,f);try(FileOutputStream out=new FileOutputStream(f)){copy(z,out,MAX_ORA);out.getFD().sync();}}
                else throw new IOException("Not a drawing backup: "+n);z.closeEntry();
            }}
            if(manifest==null||!"creative-drawing-backup".equals(manifest.optString("format"))||manifest.optInt("version")!=1)throw new IOException("Unsupported backup");
            JSONArray a=manifest.getJSONArray("records");if(a.length()!=incoming.size())throw new IOException("Missing artwork");
            JSONObject next=cloneState(),r=next.getJSONObject("records");Set<String> keys=new HashSet<>();
            JSONArray folders=next.getJSONArray("folders"),f=manifest.getJSONArray("folders");Set<String> names=new HashSet<>();for(int i=0;i<folders.length();i++)names.add(folders.getString(i));for(int i=0;i<f.length();i++){String name=f.getString(i);if(name.isEmpty()||name.length()>100)throw new IOException("Invalid folder");if(names.add(name))folders.put(name);}
            for(int i=0;i<a.length();i++){JSONObject m=normalize(a.getJSONObject(i));String key=m.getString("id");File tmp=incoming.get(key);if(tmp==null||!keys.add(key))throw new IOException("Invalid artwork record");validateOra(tmp,m);if(!m.optString("folder").isEmpty()&&names.add(m.optString("folder")))folders.put(m.optString("folder"));
                if(r.has(key))key=uid();File dest=new File(files,uid()+".ora");if(!tmp.renameTo(dest))throw new IOException("Cannot restore file");installed.add(dest);m.put("id",key).put("file",dest.getName()).put("size",dest.length());r.put(key,m);
            }
            commit(next);done=true;return a.length();
        }finally{for(File f:incoming.values())f.delete();if(!done)for(File f:installed)f.delete();}
    }
    private static void pngDpi(InputStream input,OutputStream output,int dpi)throws IOException{
        DataInputStream in=new DataInputStream(input);DataOutputStream out=new DataOutputStream(output);byte[] sig=new byte[8];in.readFully(sig);if(!Arrays.equals(sig,new byte[]{(byte)137,80,78,71,13,10,26,10}))throw new IOException("Invalid PNG");out.write(sig);
        boolean end=false;while(!end){int len=in.readInt();if(len<0||len>MAX_ORA)throw new IOException("Invalid PNG chunk");byte[] type=new byte[4];in.readFully(type);String t=new String(type,StandardCharsets.US_ASCII);
            if("pHYs".equals(t)){if(len!=9)throw new IOException("Invalid DPI chunk");byte[] skip=new byte[13];in.readFully(skip);continue;}
            out.writeInt(len);out.write(type);byte[] buf=new byte[65536];int remain=len;while(remain>0){int n=Math.min(remain,buf.length);in.readFully(buf,0,n);out.write(buf,0,n);remain-=n;}out.writeInt(in.readInt());
            if("IHDR".equals(t)){int ppm=(int)Math.round(dpi/0.0254);ByteArrayOutputStream b=new ByteArrayOutputStream();DataOutputStream d=new DataOutputStream(b);d.writeInt(ppm);d.writeInt(ppm);d.writeByte(1);byte[] data=b.toByteArray(),tag="pHYs".getBytes(StandardCharsets.US_ASCII);CRC32 crc=new CRC32();crc.update(tag);crc.update(data);out.writeInt(9);out.write(tag);out.write(data);out.writeInt((int)crc.getValue());}
            end="IEND".equals(t);
        }out.flush();
    }
    synchronized void exportImage(String key,String format,OutputStream out)throws Exception{
        JSONObject m=record(key);try(ZipFile z=new ZipFile(file(m))){ZipEntry e=z.getEntry("mergedimage.png");if(e==null)throw new IOException("Merged image unavailable");
            if("png".equals(format)){try(InputStream in=z.getInputStream(e)){pngDpi(in,out,m.getInt("dpi"));}}
            else if("jpg".equals(format)){Bitmap b;try(InputStream in=z.getInputStream(e)){b=BitmapFactory.decodeStream(in);}if(b==null)throw new IOException("Cannot decode image");
                Bitmap white=Bitmap.createBitmap(b.getWidth(),b.getHeight(),Bitmap.Config.ARGB_8888);try{android.graphics.Canvas c=new android.graphics.Canvas(white);c.drawColor(android.graphics.Color.WHITE);c.drawBitmap(b,0,0,null);ByteArrayOutputStream jpg=new ByteArrayOutputStream();if(!white.compress(Bitmap.CompressFormat.JPEG,95,jpg))throw new IOException("JPEG encode failed");byte[] data=jpg.toByteArray();int dpi=m.getInt("dpi");
                    // Android JPEG normally includes JFIF; update its density, or insert JFIF APP0.
                    if(data.length>20&&(data[2]&255)==255&&(data[3]&255)==224&&data[6]=='J'&&data[7]=='F'&&data[8]=='I'&&data[9]=='F'){data[13]=1;data[14]=(byte)(dpi>>8);data[15]=(byte)dpi;data[16]=(byte)(dpi>>8);data[17]=(byte)dpi;out.write(data);}
                    else{out.write(data,0,2);out.write(new byte[]{(byte)255,(byte)224,0,16,74,70,73,70,0,1,1,1,(byte)(dpi>>8),(byte)dpi,(byte)(dpi>>8),(byte)dpi,0,0});out.write(data,2,data.length-2);}
                }finally{white.recycle();b.recycle();}
            }else throw new IOException("Unknown image format");
        }
    }
}
