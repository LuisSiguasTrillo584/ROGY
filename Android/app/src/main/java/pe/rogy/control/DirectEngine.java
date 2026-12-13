package pe.rogy.control;
import org.json.*;
/** Local route sequencer. Only declared actions; no camera, obstacle or cloud dependency. */
final class DirectEngine {
 interface Host {void present(JSONObject p,String destination);void speak(String text);void audio(String id,long start,long end);void silence();boolean speechBusy();boolean audioBusy();}
 static final class Input {boolean bt,angleFresh;double yaw;char applied='S';int pwm;}
 private final Host host;private JSONObject route,step;private JSONArray steps;private String destination="",status="idle",reason="Listo",phase="";private int index;private boolean active,single,finishStage;private HeadingHold heading;private int[] wheels;private char command='S';private int power;private long tickAt,phaseAt,elapsed,settled,noAckAt,turnProgressAt,timedAt;private double turnStart,target,lastYaw;private boolean quick;private int quickMs=200,quickPct=30;private long reverseAt;
 DirectEngine(Host h){host=h;}
 /** Parada rápida opcional (4.6): al terminar un tramo por tiempo invierte el sentido unos milisegundos con potencia limitada y luego manda S (freno corto del ESP32). Nunca en PARAR, fallos ni cancelaciones. */
 void quickStop(boolean on,int ms,int percent){quick=on;quickMs=Math.max(0,Math.min(600,ms));quickPct=Math.max(10,Math.min(60,percent));}
 static char opposite(char c){switch(c){case 'F':return 'B';case 'B':return 'F';case 'L':return 'R';case 'R':return 'L';case 'E':return 'Q';case 'Q':return 'E';default:if(c>='1'&&c<='4')return (char)(c+4);if(c>='5'&&c<='8')return (char)(c-4);return 'S';}}
 void completeForSimulation(){host.silence();complete();}
 boolean active(){return active;}
 char command(){return command;}
 int power(){return power;}
 int[] wheels(){return wheels==null?null:wheels.clone();}
 private static boolean holds(JSONObject s){return s.optString("type").equals("move")&&s.optBoolean("holdHeading",false);}
 void start(JSONObject source,int onlyIndex,String dest,Input i,long now)throws Exception{
  if(active)throw new Exception("Termina o detén la ejecución actual");RouteBook.route(source);if(source.getJSONArray("steps").length()==0)throw new Exception("Agrega una indicación a la ruta");
  int first=onlyIndex<0?0:onlyIndex;if(first>=source.getJSONArray("steps").length())throw new Exception("Indicación fuera de rango");
  JSONObject chosen=source.getJSONArray("steps").getJSONObject(first);if(holds(chosen)&&(!i.angleFresh||!Double.isFinite(i.yaw)))throw new Exception("Mantener rumbo necesita lectura reciente del giroscopio. Desactiva la opción para probar por tiempo");if(moving(chosen)&&!i.bt)throw new Exception("Conecta el ESP32 para probar movimiento");if(chosen.optString("type").equals("turn")&&chosen.optString("turnMode","angle").equals("angle")&&!i.angleFresh)throw new Exception("Sin lectura angular. Fija el celular o selecciona giro por tiempo calibrado");
  host.silence();route=RouteBook.obj(source.toString());steps=route.getJSONArray("steps");destination=dest.isEmpty()?route.getString("target"):dest;index=first;single=onlyIndex>=0;active=true;finishStage=false;tickAt=now;load(i,now);
 }
 private static boolean moving(JSONObject s){return java.util.Arrays.asList("move","turn","motor").contains(s.optString("type"));}
 private JSONObject combine(JSONObject base,JSONObject more)throws Exception{JSONObject r=base==null?new JSONObject():new JSONObject(base.toString());if(more!=null){java.util.Iterator<String> keys=more.keys();while(keys.hasNext()){String k=keys.next();if(!more.optString(k).isEmpty())r.put(k,more.get(k));}}return r;}
 private String expand(String s){return s.replace("{destino}",destination);}
 private void load(Input i,long now)throws Exception{
  command='S';wheels=null;heading=null;power=0;elapsed=settled=timedAt=reverseAt=0;noAckAt=turnProgressAt=phaseAt=now;lastYaw=i.yaw;status="running";
  if(index>=steps.length()){if(!single&&!route.optString("finishSpeech").trim().isEmpty()){finishStage=true;phase="finish";host.speak(expand(route.optString("finishSpeech")));reason="Mensaje final de ruta";}else complete();return;}
  step=steps.getJSONObject(index);phase=step.getString("type");JSONObject p=combine(route.optJSONObject("presentation"),step.optJSONObject("presentation"));host.present(p,destination);reason="Indicación "+(index+1)+" · "+phase;
  if(holds(step)){if(!i.angleFresh||!Double.isFinite(i.yaw)){fail("Sin lectura angular para mantener rumbo");return;}heading=new HeadingHold(i.yaw,step.optDouble("headingGain",1),step.optDouble("headingLimit",12),step.getInt("power"));}
  if(moving(step)&&!i.bt){fail("Bluetooth sin confirmación reciente");return;}
  if(phase.equals("turn")&&step.optString("turnMode","angle").equals("angle")){if(step.optString("turnMode","angle").equals("angle")&&!i.angleFresh){fail("Sin lectura angular reciente");return;}turnStart=i.yaw;target=turnStart+step.optDouble("degrees");}
  if(phase.equals("say"))host.speak(expand(step.optString("text")));if(phase.equals("audio"))host.audio(step.getString("audio"),step.optLong("startMs",0),step.optLong("endMs",0));
 }
 private void complete(){active=false;command='S';wheels=null;power=0;status="completed";reason=single?"Indicación finalizada":"Ruta finalizada";}
 private void next(Input i,long now)throws Exception{command='S';wheels=null;power=0;if(single){complete();return;}index++;load(i,now);}
 void stop(String why){active=false;command='S';wheels=null;power=0;status="cancelled";reason=why;host.silence();}
 private void fail(String why){active=false;command='S';wheels=null;power=0;status="failed";reason=why;host.silence();}
 void tick(Input i,long now){if(!active)return;long raw=now-tickAt,dt=Math.max(0,Math.min(120,raw));tickAt=now;if(raw>1000){fail("La app se demoró más de 1 s (pantalla, llamada u otra app). Vuelve a iniciar");return;}try{
  if(finishStage){if(!host.speechBusy()||now-phaseAt>60000)complete();return;}
  boolean motion=moving(step);if(motion&&!i.bt){fail("Bluetooth perdido: motores detenidos");return;}
  if(phase.equals("say")){if(!host.speechBusy()||now-phaseAt>60000)next(i,now);return;}
  if(phase.equals("audio")){if(!host.audioBusy()||now-phaseAt>=step.getDouble("seconds")*1000){host.silence();next(i,now);}return;}
  if(phase.equals("show")){if(now-phaseAt>=step.optDouble("seconds",1.5)*1000)next(i,now);return;}
  if(phase.equals("wait")){if(i.applied=='S')elapsed+=dt;if(elapsed>=step.getDouble("seconds")*1000)next(i,now);return;}
  if(phase.equals("turn")&&step.optString("turnMode","angle").equals("angle")){
   if(!i.angleFresh){fail("Lectura angular perdida");return;}double degrees=step.getDouble("degrees"),error=target-i.yaw;
   if((i.yaw-turnStart)*Math.signum(degrees)<-15){fail("El giro medido va al contrario. Revisa sentido IMU y ruedas");return;}
   if(Math.abs(i.yaw-lastYaw)>1){turnProgressAt=now;lastYaw=i.yaw;}
   if(Math.abs(error)<=3){command='S';wheels=null;power=0;if(settled==0)settled=now;if(i.applied=='S'&&now-settled>=300)next(i,now);return;}
   if(now-turnProgressAt>4000||now-phaseAt>60000){fail("No se completó el giro. Revisa potencia y rueda");return;}
   if(settled!=0){settled=0;noAckAt=now;}command=error>0?'E':'Q';/* 4.8.3: cerca del ángulo baja hasta 40 % para no pasarse; si se atasca (menos de 1° en 0,5 s), vuelve a subir hacia la potencia pedida en 1 s. Con la rampa y el tope del firmware 4.5.1, el 40 % no alcanzaba para girar las mecanum. */double slow=Math.max(.4,Math.min(1,Math.abs(error)/30)),stall=Math.min(1,Math.max(0,(now-turnProgressAt-500)/1000.0));power=Math.max(1,(int)Math.round(step.getDouble("power")*Math.min(1,slow+stall*(1-slow))));reason="Giro · faltan "+Math.round(error)+"°";return;
  }
  long duration=(long)((phase.equals("turn")?step.optDouble("seconds",step.optDouble("seconds90",1)*Math.abs(step.getDouble("degrees"))/90):step.getDouble("seconds"))*1000);
  char desired=phase.equals("turn")?(step.getDouble("degrees")>0?'E':'Q'):phase.equals("motor")?(char)('0'+step.getInt("motor")):step.optString("direction","F").charAt(0);
  if(heading!=null){if(!i.angleFresh){fail("Giroscopio sin datos recientes durante corrección de rumbo");return;}heading.update(i.yaw,dt);desired='V';}
  if(phase.equals("turn")){if(timedAt==0&&command==desired&&i.applied==desired&&i.pwm>0)timedAt=now;if(timedAt!=0){elapsed=now-timedAt;noAckAt=now;}}else if(command==desired&&i.applied==desired&&i.pwm>0){elapsed+=dt;noAckAt=now;}if(now-noAckAt>3000&&elapsed<duration){fail("ESP32 no confirma movimiento. Revisa conexión y firmware");return;}
  if(elapsed>=duration){String stopMode=step.optString("stopMode","general");boolean own=stopMode.equals("custom");int qMs=own?Math.max(0,Math.min(600,step.optInt("stopMs",quickMs))):quickMs,qPct=own?Math.max(10,Math.min(60,step.optInt("stopPower",quickPct))):quickPct;if((own||(quick&&stopMode.equals("general")))&&qMs>0&&reverseAt==0&&command!='S'&&power>0){char back=opposite(command=='V'?step.optString("direction","F").charAt(0):command);if(back!='S'){reverseAt=now;command=back;wheels=null;power=Math.min(power,qPct);}}if(reverseAt!=0&&command!='S'&&now-reverseAt<qMs){reason="Parada rápida · contramarcha "+qMs+" ms"+(own?" (calibrada)":"");return;}command='S';wheels=null;power=0;if(settled==0)settled=now;if(i.applied=='S'&&now-settled>=200)next(i,now);return;}
  command=desired;power=step.getInt("power");wheels=heading==null?null:WheelMix.mix(step.optString("direction","F").charAt(0),power,heading.correction);reason="Indicación "+(index+1)+" · "+String.format(java.util.Locale.ROOT,"%.1f / %.1f s",elapsed/1000.,duration/1000.);
 }catch(Exception e){fail(e.getMessage());}}
 JSONObject snapshot(){JSONObject r=new JSONObject();try{r.put("active",active).put("status",status).put("reason",reason).put("route",route==null?"":route.optString("id")).put("routeName",route==null?"":route.optString("name")).put("index",index).put("single",single).put("phase",phase).put("elapsedMs",elapsed).put("targetAngle",target).put("command",String.valueOf(command)).put("power",power).put("holding",active&&heading!=null).put("quickStopping",active&&reverseAt!=0&&command!='S').put("headingTarget",heading==null?0:heading.reference).put("headingError",heading==null?0:heading.error).put("headingCorrection",heading==null?0:heading.correction).put("wheels",wheels==null?new JSONArray():new JSONArray(wheels));}catch(Exception ignored){}return r;}
}
