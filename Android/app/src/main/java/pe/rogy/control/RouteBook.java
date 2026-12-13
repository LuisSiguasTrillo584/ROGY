package pe.rogy.control;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
/** The phone owns the editable library. No server or remote motor commands. */
final class RouteBook {
 private final File file;private JSONObject data;
 RouteBook(File f){file=f;try{data=new JSONObject(new String(read(f,2000000),StandardCharsets.UTF_8));/* 4.7: un croquis dañado nunca debe costar las rutas: se descarta solo el croquis */if(data.has("croquis")){try{croquis(data.optJSONObject("croquis"));}catch(Exception bad){data.remove("croquis");}}validate(data);if(data.optInt("schema")==4){data.put("schema",5);}}catch(Exception e){if(f.exists())f.renameTo(new File(f.getPath()+".broken."+System.currentTimeMillis()));data=defaults();try{persist();}catch(Exception ignored){}}}
 static byte[] read(File file,int max)throws Exception{try(InputStream in=new FileInputStream(file)){ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] b=new byte[4096];int n;while((n=in.read(b))!=-1){if(out.size()+n>max)throw new IOException("Archivo demasiado grande");out.write(b,0,n);}return out.toByteArray();}}
 static String id(){return UUID.randomUUID().toString().replace("-","");}
 static JSONObject o(){return new JSONObject();}
 static JSONObject obj(String text){try{return new JSONObject(text);}catch(Exception e){return o();}}
 private static void number(JSONObject o,String k,double lo,double hi)throws Exception{double n=o.getDouble(k);if(!Double.isFinite(n)||n<lo||n>hi)throw new Exception(k+": valor entre "+lo+" y "+hi);}
 static void presentation(JSONObject p)throws Exception{if(p==null)return;String mood=p.optString("mood","happy");if(!Arrays.asList("happy","neutral","curious","wink","sleep","excited").contains(mood))throw new Exception("Gesto inválido");if(!p.optString("color","#25dce6").matches("#[0-9a-fA-F]{6}"))throw new Exception("Color inválido");for(String k:new String[]{"title","target","subtitle"})if(p.optString(k).length()>180)throw new Exception("Letrero demasiado largo");}
 static void route(JSONObject r)throws Exception{
  if(!r.optString("id").matches("[a-zA-Z0-9_]{1,48}"))throw new Exception("ID de ruta inválido");
  for(String k:new String[]{"name","source","target"})if(r.optString(k).trim().isEmpty()||r.optString(k).length()>80)throw new Exception("Completa nombre, origen y destino");
  presentation(r.optJSONObject("presentation"));if(r.optString("finishSpeech").length()>500)throw new Exception("Mensaje final demasiado largo");
  /* 4.8: ambiente del croquis al que pertenece la ruta y si es un trayecto calculado para una misión */if(r.has("env")&&!r.optString("env").matches("[a-zA-Z0-9_]{1,48}"))throw new Exception("Ambiente de la ruta inválido");if(r.has("trip")&&!(r.get("trip") instanceof Boolean))throw new Exception("Trayecto inválido");
  JSONArray steps=r.getJSONArray("steps");if(steps.length()>80)throw new Exception("Máximo 80 indicaciones por ruta");
  for(int n=0;n<steps.length();n++){JSONObject s=steps.getJSONObject(n);String t=s.optString("type");
   if(!Arrays.asList("move","turn","wait","say","show","audio","motor").contains(t))throw new Exception("Indicación desconocida");presentation(s.optJSONObject("presentation"));
   if(t.equals("show")&&s.has("seconds"))number(s,"seconds",.1,60);
   if(Arrays.asList("move","motor","wait","audio").contains(t))number(s,"seconds",.1,t.equals("audio")?300:60);
   if(Arrays.asList("move","turn","motor").contains(t)){number(s,"power",1,100);if(s.has("stopMode")&&!Arrays.asList("general","custom","off").contains(s.optString("stopMode")))throw new Exception("Parada de la indicación inválida");if(s.optString("stopMode").equals("custom")){double ms=s.optDouble("stopMs",Double.NaN),pw=s.optDouble("stopPower",Double.NaN);if(!(ms>=100&&ms<=600))throw new Exception("Indicación "+(n+1)+": tiempo de parada entre 100 y 600 ms");if(!(pw>=10&&pw<=60))throw new Exception("Indicación "+(n+1)+": potencia de parada entre 10 y 60 %");}}
   if(t.equals("move")&&!Arrays.asList("F","B","L","R").contains(s.optString("direction","F")))throw new Exception("Dirección inválida");
   if(t.equals("move")){if(s.has("holdHeading")&&!(s.get("holdHeading") instanceof Boolean))throw new Exception("Corrección de rumbo inválida");if(s.has("headingGain"))number(s,"headingGain",.1,5);if(s.has("headingLimit"))number(s,"headingLimit",1,40);}
   if(t.equals("motor"))number(s,"motor",1,8);
   if(t.equals("turn")){number(s,"degrees",-360,360);if(Math.abs(s.getDouble("degrees"))<1)throw new Exception("Giro mínimo de 1 grado");if(!Arrays.asList("angle","time").contains(s.optString("turnMode","angle")))throw new Exception("Modo de giro inválido");if(s.optString("turnMode","angle").equals("time")){if(s.has("seconds"))number(s,"seconds",.1,60);else number(s,"seconds90",.1,10);}}
   if(t.equals("say")&&(s.optString("text").trim().isEmpty()||s.optString("text").length()>500))throw new Exception("Escribe el texto que debe decir");
   if(t.equals("audio")){if(s.has("startMs"))number(s,"startMs",0,86400000);if(s.has("endMs")){number(s,"endMs",0,86400000);if(s.optLong("endMs")>0&&s.optLong("endMs")<=s.optLong("startMs",0))throw new Exception("Recorte de audio inválido");}}
   if(t.equals("audio")&&!s.optString("audio").matches("[a-f0-9]{32}\\.(mp3|wav|ogg|m4a|aac)"))throw new Exception("Elige un audio importado");
  }
 }
 private static String place(String x){return x.trim().toUpperCase(Locale.ROOT);}
 static void missionBase(JSONObject m)throws Exception{/* 4.8.1: destino con nombre libre (A601, Baño…), hasta 40 caracteres y sin caracteres de control */String d=m.optString("destination");if(!m.optString("id").matches("[a-zA-Z0-9_]{1,48}")||d.length()>40||!d.equals(d.replaceAll("\\p{Cntrl}",""))||(m.optBoolean("enabled")&&d.trim().isEmpty()))throw new Exception("Misión: escribe el destino, por ejemplo A601 o Baño");if(m.optString("name").length()>80)throw new Exception("Nombre de misión demasiado largo");if(m.has("env")&&!m.optString("env").matches("[a-zA-Z0-9_]{1,48}"))throw new Exception("Ambiente de la misión inválido");MissionPlan.structure(m);}
 static void mission(JSONObject m,Map<String,JSONObject> routes)throws Exception{missionBase(m);MissionPlan.validate(m,routes);}
 /** 4.7: croquis de la pantalla «Croquis». Solo lo usa la interfaz (nunca se ejecuta tal cual: para moverse se
  *  convierte en rutas normales), así que aquí se limita su tamaño y se revisa que sea coherente. */
 private static void text(JSONObject o,String k,int max,boolean required)throws Exception{String v=o.optString(k);if((required&&v.trim().isEmpty())||v.length()>max)throw new Exception("Croquis: nombre vacío o demasiado largo");}
 private static void finite(JSONObject o,String k,double lo,double hi)throws Exception{if(!o.has(k)||o.isNull(k))return;double n=o.optDouble(k,Double.NaN);if(!Double.isFinite(n)||n<lo||n>hi)throw new Exception("Croquis: "+k+" fuera de rango");}
 private static JSONArray list(JSONObject o,String k,int max)throws Exception{JSONArray a=o.optJSONArray(k);if(a==null)throw new Exception("Croquis: falta "+k);if(a.length()>max)throw new Exception("Croquis: demasiados elementos en "+k);return a;}
 static void croquis(JSONObject c)throws Exception{
  if(c==null)throw new Exception("Croquis inválido");if(c.toString().length()>600000)throw new Exception("Croquis demasiado grande");
  JSONObject d=c.optJSONObject("data");if(d==null)throw new Exception("Croquis inválido");finite(c,"updatedAt",0,9e15);
  JSONArray envs=list(d,"envs",12);if(envs.length()<1)throw new Exception("Croquis: falta un ambiente");
  for(int e=0;e<envs.length();e++){JSONObject env=envs.getJSONObject(e);text(env,"name",60,true);
   JSONArray pts=list(env,"points",80);boolean base=false;for(int i=0;i<pts.length();i++){JSONObject p=pts.getJSONObject(i);text(p,"name",40,true);finite(p,"h",-720,720);if(p.optString("id").equals("base"))base=true;}if(!base)throw new Exception("Croquis: cada ambiente necesita BASE");
   /* desde 4.8 las rutas viven en el libro (routes con env); un croquis 4.7 aún puede traerlas aquí */JSONArray rr=env.has("routes")?list(env,"routes",150):new JSONArray();for(int i=0;i<rr.length();i++){JSONArray st=list(rr.getJSONObject(i),"steps",200);for(int k=0;k<st.length();k++){JSONObject s=st.getJSONObject(k);String t=s.optString("type");if(!t.equals("move")&&!t.equals("turn"))throw new Exception("Croquis: paso desconocido");finite(s,"power",1,100);if(t.equals("move")){finite(s,"seconds",0,600);if(!Arrays.asList("F","B","L","R").contains(s.optString("direction","F")))throw new Exception("Croquis: dirección inválida");}else finite(s,"degrees",-360,360);}}
   JSONArray mm=env.optJSONArray("missions");if(mm!=null&&mm.length()>30)throw new Exception("Croquis: demasiadas misiones");}
  JSONArray cals=d.optJSONArray("cals");if(cals!=null){if(cals.length()>12)throw new Exception("Croquis: demasiadas calibraciones");for(int i=0;i<cals.length();i++){JSONObject cal=cals.getJSONObject(i);text(cal,"name",40,true);JSONArray gg=list(cal,"groups",20);for(int g=0;g<gg.length();g++){JSONObject gr=gg.getJSONObject(g);finite(gr,"p",1,100);JSONArray rows=list(gr,"rows",40);for(int r=0;r<rows.length();r++){finite(rows.getJSONObject(r),"s",0,600);finite(rows.getJSONObject(r),"m",0,1000);}}}}
 }
 static void validate(JSONObject d)throws Exception{
  if(d.has("croquis"))croquis(d.optJSONObject("croquis"));
  if(d.has("yawSign")&&d.getInt("yawSign")!=1&&d.getInt("yawSign")!=-1)throw new Exception("Sentido del ángulo inválido");if(d.optInt("schema")!=4&&d.optInt("schema")!=5)throw new Exception("Formato de archivo no reconocido");for(String k:new String[]{"ttsEngine","ttsVoice"})if(d.optString(k).length()>200)throw new Exception("Voz inválida");if(d.optString("rogyPronunciation","Rogui").length()>40)throw new Exception("Pronunciación demasiado larga");if(d.has("ttsRate"))number(d,"ttsRate",.5,1.5);if(d.has("quickStop")&&!(d.get("quickStop") instanceof Boolean))throw new Exception("Parada rápida inválida");if(d.has("quickStopMs"))number(d,"quickStopMs",100,600);if(d.has("quickStopPower"))number(d,"quickStopPower",10,60);if(d.has("ttsPitch"))number(d,"ttsPitch",.5,1.5);JSONArray a=d.getJSONArray("routes"),missions=d.getJSONArray("missions");if(a.length()>150||missions.length()>60)throw new Exception("Máximo 150 rutas y 60 misiones");Map<String,JSONObject> map=new LinkedHashMap<>();Set<String> destinations=new HashSet<>(),ids=new HashSet<>();
  for(int n=0;n<a.length();n++){JSONObject r=a.getJSONObject(n);route(r);if(map.put(r.getString("id"),r)!=null)throw new Exception("Ruta duplicada");}
  for(int n=0;n<missions.length();n++){JSONObject m=missions.getJSONObject(n);missionBase(m);if(!ids.add(m.getString("id")))throw new Exception("Identificador de misión repetido");if(m.optBoolean("enabled")&&!destinations.add(place(m.getString("destination"))))throw new Exception("Solo una misión habilitada por destino");if(m.optBoolean("enabled"))mission(m,map);}
 }
 synchronized JSONObject snapshot(){return obj(data.toString());}
 synchronized void replace(JSONObject d)throws Exception{validate(d);JSONObject previous=data;data=obj(d.toString());data.put("schema",5);try{persist();}catch(Exception e){data=previous;throw e;}}
 private void persist()throws Exception{file.getParentFile().mkdirs();File tmp=new File(file.getPath()+".tmp");try(FileOutputStream out=new FileOutputStream(tmp)){out.write(data.toString(2).getBytes(StandardCharsets.UTF_8));out.getFD().sync();}if(!tmp.renameTo(file)){try{java.nio.file.Files.move(tmp.toPath(),file.toPath(),java.nio.file.StandardCopyOption.REPLACE_EXISTING);}catch(Exception e){throw new IOException("No se pudo guardar. Revisa el almacenamiento.");}}}
 static JSONObject step(String type)throws Exception{JSONObject s=new JSONObject().put("type",type).put("presentation",o());switch(type){case "move":s.put("seconds",1).put("power",45).put("direction","F").put("holdHeading",false).put("headingGain",1).put("headingLimit",12);break;case "turn":s.put("degrees",90).put("power",35).put("turnMode","angle").put("seconds90",1).put("seconds",1);break;case "show":s.put("seconds",1.5);break;case "wait":s.put("seconds",1);break;case "say":s.put("text","Hola, soy ROGY.");break;case "audio":s.put("seconds",15).put("audio","");break;case "motor":s.put("seconds",1).put("motor",1).put("power",45);break;}return s;}
 static JSONObject defaults(){try{JSONArray rr=new JSONArray();String[][] pairs={{"base_usuario","BASE","USUARIO"},{"usuario_base","USUARIO","BASE"},{"usuario_a601","USUARIO","A601"},{"a601_base","A601","BASE"},{"usuario_a602","USUARIO","A602"},{"a602_base","A602","BASE"}};
  for(String[] p:pairs){JSONObject pr=new JSONObject().put("mood","happy").put("color","#25dce6").put("title",p[2].equals("BASE")?"Regresando a":"Dirigiéndose a").put("target",p[2]).put("subtitle","");JSONArray steps=new JSONArray().put(step("move"));rr.put(new JSONObject().put("id",p[0]).put("name",p[1]+" → "+p[2]).put("source",p[1]).put("target",p[2]).put("presentation",pr).put("finishSpeech","").put("steps",steps));}
  JSONArray mm=new JSONArray();for(String dest:new String[]{"A601","A602"})mm.put(new JSONObject().put("id","m_"+dest.toLowerCase(Locale.ROOT)).put("destination",dest).put("pickup","base_usuario").put("guide","usuario_"+dest.toLowerCase(Locale.ROOT)).put("return",dest.toLowerCase(Locale.ROOT)+"_base").put("timeoutReturn","usuario_base").put("pickupWait",30).put("arrivalWait",30).put("pickupPrompt","Hola, soy ROGY. ¿Comenzamos el recorrido?").put("arrivalPrompt","Ya llegamos, ¡suerte! Confirma cuando finalice la guía.").put("enabled",false));
  return new JSONObject().put("schema",5).put("routes",rr).put("missions",mm).put("yawSign",1).put("voice",true);
 }catch(Exception e){throw new IllegalStateException(e);}}
}
