package com.suni.creativestudio.storyhand;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import java.util.regex.*;

/** Lazy, loopback-only, token-protected transport for WebView video seeking. */
final class BlogVideoServer implements Closeable {
    private final ServerSocket server;
    private final ThreadPoolExecutor workers=new ThreadPoolExecutor(0,6,20,TimeUnit.SECONDS,new SynchronousQueue<>());
    private final Set<Socket> clients=ConcurrentHashMap.newKeySet();
    private final Map<String,Asset> assets=new LinkedHashMap<>();
    private volatile boolean closed;
    private static final class Asset {
        final File file; final String mime;
        Asset(File file,String mime){this.file=file;this.mime=mime;}
    }
    BlogVideoServer() throws IOException {
        server=new ServerSocket();
        server.bind(new InetSocketAddress(InetAddress.getByName("127.0.0.1"),0));
        Thread t=new Thread(this::accept,"blog-video-http");t.setDaemon(true);t.start();
    }
    synchronized String url(File file,String mime){
        if(closed||!file.isFile())return "";
        if(mime==null||!mime.matches("video/[a-zA-Z0-9.+-]+"))mime="video/mp4";
        String key=null;
        for(Map.Entry<String,Asset> e:assets.entrySet())if(e.getValue().file.equals(file)){key=e.getKey();break;}
        if(key==null){key=UUID.randomUUID().toString();assets.put(key,new Asset(file,mime));}
        return "http://127.0.0.1:"+server.getLocalPort()+"/"+key;
    }
    private void accept(){
        while(!closed)try{
            Socket c=server.accept();clients.add(c);
            try{workers.execute(()->serve(c));}catch(RejectedExecutionException e){clients.remove(c);c.close();}
        }catch(IOException e){break;}
    }
    private static String line(InputStream in)throws IOException{
        ByteArrayOutputStream b=new ByteArrayOutputStream();int c;
        while((c=in.read())!=-1&&c!='\n'){if(b.size()>=8192)throw new IOException("header too long");if(c!='\r')b.write(c);}
        return c==-1&&b.size()==0?null:b.toString("US-ASCII");
    }
    private static void header(OutputStream out,int status,String reason,String fields)throws IOException{
        out.write(("HTTP/1.1 "+status+" "+reason+"\r\nConnection: close\r\nCache-Control: no-store\r\nAccess-Control-Allow-Origin: https://creative.local\r\nAccess-Control-Allow-Methods: GET, HEAD, OPTIONS\r\nAccess-Control-Allow-Headers: Range\r\nAccess-Control-Allow-Private-Network: true\r\nAccess-Control-Expose-Headers: Content-Range, Content-Length, Accept-Ranges\r\n"+fields+"\r\n").getBytes(StandardCharsets.US_ASCII));
    }
    private void serve(Socket c){
        try(Socket socket=c){
            socket.setSoTimeout(10000);
            InputStream in=new BufferedInputStream(socket.getInputStream());OutputStream out=new BufferedOutputStream(socket.getOutputStream());
            String request=line(in);if(request==null)return;String[] p=request.split(" ");if(p.length!=3)return;
            String method=p[0],path=p[1],range=null,origin=null;int count=0;String h;
            while((h=line(in))!=null&&!h.isEmpty()){if(++count>64)return;int k=h.indexOf(':');if(k<0)continue;String n=h.substring(0,k).trim(),v=h.substring(k+1).trim();if(n.equalsIgnoreCase("Range"))range=v;if(n.equalsIgnoreCase("Origin"))origin=v;}
            Asset a; synchronized(this){a=path.startsWith("/")?assets.get(path.substring(1)):null;}
            if(a==null||!a.file.isFile()||(origin!=null&&!origin.equals("https://creative.local"))){header(out,404,"Not Found","Content-Length: 0\r\n");out.flush();return;}
            if(method.equals("OPTIONS")){header(out,204,"No Content","Content-Length: 0\r\n");out.flush();return;}
            if(!method.equals("GET")&&!method.equals("HEAD")){header(out,405,"Method Not Allowed","Content-Length: 0\r\n");out.flush();return;}
            try(RandomAccessFile f=new RandomAccessFile(a.file,"r")){
                long total=f.length(),start=0,end=total-1;boolean partial=range!=null;
                if(partial){
                    Matcher m=Pattern.compile("bytes=([0-9]*)-([0-9]*)").matcher(range);
                    try{if(!m.matches())throw new NumberFormatException();if(m.group(1).isEmpty()){long suffix=Long.parseLong(m.group(2));start=Math.max(0,total-suffix);}else{start=Long.parseLong(m.group(1));if(!m.group(2).isEmpty())end=Math.min(end,Long.parseLong(m.group(2)));}}catch(NumberFormatException e){start=total;}
                }
                if(total<=0||start>=total||start>end){header(out,416,"Range Not Satisfiable","Content-Range: bytes */"+total+"\r\nContent-Length: 0\r\n");out.flush();return;}
                long length=end-start+1;
                header(out,partial?206:200,partial?"Partial Content":"OK","Content-Type: "+a.mime+"\r\nAccept-Ranges: bytes\r\nContent-Length: "+length+"\r\n"+(partial?"Content-Range: bytes "+start+"-"+end+"/"+total+"\r\n":""));
                out.flush();if(method.equals("HEAD"))return;
                f.seek(start);byte[] buf=new byte[64*1024];long remaining=length;
                while(!closed&&remaining>0){int n=f.read(buf,0,(int)Math.min(buf.length,remaining));if(n<0)break;out.write(buf,0,n);remaining-=n;}
                out.flush();
            }
        }catch(IOException ignored){}finally{clients.remove(c);}
    }
    @Override public synchronized void close(){closed=true;try{server.close();}catch(IOException ignored){}for(Socket c:clients)try{c.close();}catch(IOException ignored){}workers.shutdownNow();assets.clear();}
}
