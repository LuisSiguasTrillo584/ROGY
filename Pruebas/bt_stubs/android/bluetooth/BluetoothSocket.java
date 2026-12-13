package android.bluetooth;
import java.io.*;import java.nio.charset.StandardCharsets;import java.util.*;
public class BluetoothSocket{
 private final PipedInputStream input=new PipedInputStream();private final PipedOutputStream replies;
 private Process firmware;public volatile boolean ack=true;public final List<String> commands=Collections.synchronizedList(new ArrayList<>());
 public BluetoothSocket(){try{replies=new PipedOutputStream(input);}catch(Exception e){throw new RuntimeException(e);}}
 public void connect()throws IOException{String binary=System.getProperty("rogy.firmware");if(binary!=null)firmware=new ProcessBuilder(binary).start();}public InputStream getInputStream(){return firmware==null?input:firmware.getInputStream();}
 public OutputStream getOutputStream(){if(firmware!=null)return new FilterOutputStream(firmware.getOutputStream()){public void write(byte[] b)throws IOException{out.write(b);out.flush();}public void write(int b)throws IOException{out.write(b);out.flush();}};return new OutputStream(){String line="";public synchronized void write(int b)throws IOException{if(b=='\n'){String s=line;line="";commands.add(s);
  if(s.startsWith("HELLO"))reply("READY,ROGY42,1234");
  else if(s.startsWith("CMD,")&&ack){String[] f=s.split(",");String dir=f[2];int p=Integer.parseInt(f[3]);String vals=dir.equals("S")?"0,0,0,0":dir.equals("B")?(-p)+","+(-p)+","+(-p)+","+(-p):p+","+p+","+p+","+p;reply("ACK,"+f[1]+","+f[2]+","+f[3]+",1234,"+vals);}
  else if(s.startsWith("VEC,")&&ack){String[] f=s.split(",");int peak=0;for(int n=2;n<6;n++)peak=Math.max(peak,Math.abs(Integer.parseInt(f[n])));reply("ACK,"+f[1]+",V,"+peak+",1234,"+f[2]+","+f[3]+","+f[4]+","+f[5]);}
 }else line+=(char)b;}public void write(byte[] b)throws IOException{for(byte c:b)write(c);}};}
 private void reply(String s)throws IOException{replies.write((s+"\n").getBytes(StandardCharsets.US_ASCII));replies.flush();}public void close()throws IOException{input.close();replies.close();if(firmware!=null)firmware.destroy();}
}
