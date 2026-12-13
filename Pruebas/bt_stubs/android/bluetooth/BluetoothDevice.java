package android.bluetooth;import java.util.UUID;
public class BluetoothDevice{public final BluetoothSocket socket=new BluetoothSocket();public String getName(){return "ESP32-double";}public BluetoothSocket createRfcommSocketToServiceRecord(UUID uuid){return socket;}}
