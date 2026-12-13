package pe.rogy.control;
import android.bluetooth.*;
import android.os.SystemClock;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
/** Bluetooth-only ROGY42. Writer heartbeat is gated by foreground UI freshness. */
final class DirectBluetooth implements AutoCloseable {
 interface Host{void lost(String why);}
 private final Host host;private volatile BluetoothSocket socket;private volatile OutputStream output;private volatile boolean running=true,ready;private volatile String reason="Sin conexión",boot="";private volatile long ackAt,uiAt;private volatile char desired='S',applied='S';private volatile int power,appliedPower;private int[] vector;private volatile int[] appliedVector=new int[4];private volatile long seq,ack;private final Object writeLock=new Object();
 DirectBluetooth(BluetoothDevice device,Host h){host=h;new Thread(()->connect(device),"ROGY-Bluetooth").start();}
 boolean ready(){return running&&ready&&SystemClock.elapsedRealtime()-ackAt<350;}
 char applied(){return ready()?applied:'S';}
 int appliedPower(){return ready()?appliedPower:0;}
 String state(){return reason;}
 int[] appliedWheels(){return ready()?appliedVector.clone():new int[4];}
 void commandWheels(int[] percentages){if(percentages==null||percentages.length!=4)throw new IllegalArgumentException("Cuatro ruedas requeridas");synchronized(writeLock){vector=new int[4];power=0;for(int n=0;n<4;n++){vector[n]=Math.max(-255,Math.min(255,Math.round(percentages[n]*255f/100f)));power=Math.max(power,Math.abs(vector[n]));}desired='V';uiAt=SystemClock.elapsedRealtime();}}
 void command(char d,int percent){synchronized(writeLock){vector=null;uiAt=SystemClock.elapsedRealtime();desired=d;power=Math.max(0,Math.min(255,Math.round(percent*255f/100f)));}}
 private void write(String text)throws Exception{synchronized(writeLock){OutputStream o=output;if(o!=null)o.write(text.getBytes(StandardCharsets.US_ASCII));}}
 void stopNow(){synchronized(writeLock){desired='S';vector=null;power=0;try{write("STOP\n");}catch(Exception ignored){}}}
 private void connect(BluetoothDevice device){try{reason="Conectando "+device.getName();socket=device.createRfcommSocketToServiceRecord(UUID.fromString("00001101-0000-1000-8000-00805F9B34FB"));final BluetoothSocket current=socket;
  Thread timeout=new Thread(()->{try{Thread.sleep(10000);if(!ready&&running)current.close();}catch(Exception ignored){}},"ROGY-BT-timeout");timeout.setDaemon(true);timeout.start();current.connect();if(!running){current.close();return;}output=current.getOutputStream();new Thread(()->read(current),"ROGY-BT-reader").start();write("HELLO,"+UUID.randomUUID().toString().replace("-","")+",ROGY42\n");
  long begin=SystemClock.elapsedRealtime();while(running&&!ready&&SystemClock.elapsedRealtime()-begin<5000)Thread.sleep(10);if(!ready)throw new IOException("Sin saludo ROGY42. Carga ROGY_Directo_BT.ino");
  while(running){long now=SystemClock.elapsedRealtime();if(now-ackAt>350)throw new IOException("ESP32 sin confirmación reciente");synchronized(writeLock){char d=now-uiAt>250?'S':desired;int p=d=='S'?0:power;long sent=++seq;if(d=='V'&&vector!=null)write("VEC,"+sent+","+vector[0]+","+vector[1]+","+vector[2]+","+vector[3]+"\n");else write("CMD,"+sent+","+d+","+p+"\n");}Thread.sleep(90);}
 }catch(Exception e){if(running)fail(e.getMessage());}}
 private void read(BluetoothSocket current){try{InputStream in=current.getInputStream();StringBuilder line=new StringBuilder();int b;while(running&&(b=in.read())!=-1){if(b=='\n'){String[] v=line.toString().trim().split(",");line.setLength(0);long now=SystemClock.elapsedRealtime();if(v.length==3&&v[0].equals("READY")&&v[1].equals("ROGY42")){boot=v[2];ackAt=now;ready=true;reason="Conectado · ROGY42";}else if(v.length==9&&v[0].equals("ACK")){long n=Long.parseLong(v[1]);if(n<=ack||n>seq)continue;if(!v[4].equals(boot))throw new IOException("ESP32 reiniciado");ack=n;ackAt=now;char direction=v[2].charAt(0);if(v[2].length()!=1||"SFBQELR12345678V".indexOf(direction)<0)throw new IOException("Confirmación de movimiento inválida");int max=Integer.parseInt(v[3]);if(max<0||max>255)throw new IOException("PWM inválido");int[] values=new int[4];int peak=0;for(int i=0;i<4;i++){values[i]=Integer.parseInt(v[5+i]);if(values[i]<-255||values[i]>255)throw new IOException("PWM de rueda inválido");peak=Math.max(peak,Math.abs(values[i]));}if(peak!=max||(direction=='S'&&max!=0))throw new IOException("Confirmación inconsistente");appliedVector=values;applied=direction;appliedPower=max;}else if(v.length>0&&v[0].equals("ERR"))throw new IOException("Firmware rechazó la orden; reconecta");}else if(b!='\r'){if(line.length()>200)throw new IOException("Respuesta demasiado larga");line.append((char)b);}}if(running)throw new IOException("Bluetooth desconectado");}catch(Exception e){if(running)fail(e.getMessage());}}
 private synchronized void fail(String why){if(!running)return;ready=false;running=false;reason=why==null?"Bluetooth desconectado":why;try{if(socket!=null)socket.close();}catch(Exception ignored){}host.lost(reason);}
 public void close(){stopNow();running=false;ready=false;try{if(socket!=null)socket.close();}catch(Exception ignored){}reason="Desconectado";}
}
