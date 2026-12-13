package pe.rogy.control;
import org.json.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
/** Read-only status and visitor request/answer endpoints. No motor endpoint. */
final class VisitorServer implements AutoCloseable {
 interface Host{JSONObject get(String visitor);JSONObject post(JSONObject body)throws Exception;byte[] asset(String name)throws Exception;}
 final int port=8765;final String key;private final Host host;private final ServerSocket server;private final ThreadPoolExecutor pool;private volatile boolean running=true;
 VisitorServer(String entry,Host h)throws Exception{key=entry;host=h;server=new ServerSocket();server.setReuseAddress(true);server.bind(new InetSocketAddress("0.0.0.0",port));pool=new ThreadPoolExecutor(2,4,30,TimeUnit.SECONDS,new ArrayBlockingQueue<>(8));new Thread(this::loop,"ROGY-Visitantes").start();}
 private void loop(){while(running)try{Socket c=server.accept();c.setSoTimeout(3000);try{pool.execute(()->handle(c));}catch(RejectedExecutionException e){c.close();}}catch(IOException ignored){}}
 private static String line(InputStream in,int max)throws Exception{ByteArrayOutputStream b=new ByteArrayOutputStream();int c;while((c=in.read())!=-1){if(c=='\n')return b.toString("US-ASCII").replace("\r","");if(b.size()>=max)throw new IOException("Cabecera excesiva");b.write(c);}return b.size()==0?null:b.toString("US-ASCII");}
 private static void send(Socket c,int status,String type,byte[] bytes)throws Exception{OutputStream out=c.getOutputStream();out.write(("HTTP/1.1 "+status+" "+(status==200?"OK":"Error")+"\r\nContent-Type: "+type+"\r\nContent-Length: "+bytes.length+"\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nX-Frame-Options: DENY\r\nReferrer-Policy: no-referrer\r\nContent-Security-Policy: default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));out.write(bytes);out.flush();}
 private void handle(Socket c){try{InputStream in=c.getInputStream();String first=line(in,1024);if(first==null)return;String[] parts=first.split(" ");if(parts.length!=3)throw new IOException("Petición inválida");String method=parts[0],path=parts[1];Map<String,String> headers=new HashMap<>();String s;int total=0;while((s=line(in,2048))!=null&&!s.isEmpty()){if((total+=s.length())>6000)throw new IOException("Cabecera excesiva");int colon=s.indexOf(':');if(colon>0)headers.put(s.substring(0,colon).trim().toLowerCase(Locale.ROOT),s.substring(colon+1).trim());}
  if(method.equals("GET")&&(path.equals("/")||path.equals("/visitor.js"))){send(c,200,path.equals("/")?"text/html; charset=utf-8":"application/javascript; charset=utf-8",host.asset(path.equals("/")?"visitor.html":"visitor.js"));return;}
  if(!key.equals(headers.get("x-rogy-entry"))){send(c,403,"application/json", "{\"error\":\"Escanea el QR vigente del robot\"}".getBytes(StandardCharsets.UTF_8));return;}
  JSONObject result;
  if(method.equals("GET")&&path.startsWith("/api/status?visitor=")){String owner=path.substring("/api/status?visitor=".length());if(!owner.matches("[a-f0-9]{32}"))throw new IOException("Visitante inválido");result=host.get(owner);}
  else if(method.equals("POST")&&path.equals("/api/action")){
   String origin=headers.get("origin"),hostname=headers.get("host");if(origin!=null&&!origin.equals("http://"+hostname))throw new IOException("Origen no permitido");if(!headers.getOrDefault("content-type","").startsWith("application/json"))throw new IOException("Usa JSON");int length=Integer.parseInt(headers.getOrDefault("content-length","0"));if(length<2||length>4096)throw new IOException("Tamaño inválido");byte[] bytes=new byte[length];int off=0,n;while(off<length&&(n=in.read(bytes,off,length-off))>0)off+=n;if(off!=length)throw new IOException("Petición incompleta");result=host.post(new JSONObject(new String(bytes,StandardCharsets.UTF_8)));
  }else{send(c,404,"application/json","{}".getBytes(StandardCharsets.UTF_8));return;}
  send(c,200,"application/json; charset=utf-8",result.toString().getBytes(StandardCharsets.UTF_8));
 }catch(Exception e){try{send(c,400,"application/json; charset=utf-8",new JSONObject().put("error",e.getMessage()==null?"No se pudo procesar":e.getMessage()).toString().getBytes(StandardCharsets.UTF_8));}catch(Exception ignored){}}finally{try{c.close();}catch(Exception ignored){}}}
 public void close(){running=false;try{server.close();}catch(Exception ignored){}pool.shutdownNow();}
}
