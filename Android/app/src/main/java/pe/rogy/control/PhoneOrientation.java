package pe.rogy.control;

import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.SystemClock;
import org.json.JSONObject;

/** Rumbo relativo del teléfono fijo al chasis; no estima posición ni distancia. */
final class PhoneOrientation implements SensorEventListener {
    final SensorManager manager;final Sensor sensor;
    final String mode;
    private final float[] matrix=new float[9];
    private boolean initialized,zeroed;
    private final HeadingAccumulator heading=new HeadingAccumulator();
    private double zero;
    volatile double continuous;
    volatile long at;
    volatile int reference;
    PhoneOrientation(Context c){
        manager=(SensorManager)c.getSystemService(Context.SENSOR_SERVICE);
        Sensor s=manager==null?null:manager.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR);
        mode=s==null?"rotation_vector_magnetic":"game_rotation_vector";
        sensor=s!=null?s:manager==null?null:manager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
    }
    void start(){if(sensor!=null)manager.registerListener(this,sensor,20000);}
    void stop(){if(manager!=null)manager.unregisterListener(this);at=0;initialized=false;zeroed=false;heading.reset();}
    boolean fresh(long now){return initialized&&at>0&&now-at<400;}
    boolean zero(){if(!fresh(SystemClock.elapsedRealtime()))return false;zero=continuous;zeroed=true;reference++;return true;}
    boolean ready(long now){return zeroed&&fresh(now);}
    double relative(){return continuous-zero;}
    @Override public void onSensorChanged(SensorEvent e){
        SensorManager.getRotationMatrixFromVector(matrix,e.values);
        if(!heading.update(matrix))return;
        continuous=heading.continuous;initialized=true;at=SystemClock.elapsedRealtime();
    }
    @Override public void onAccuracyChanged(Sensor sensor,int accuracy){}
    JSONObject snapshot(){JSONObject j=new JSONObject();try{long now=SystemClock.elapsedRealtime();j.put("available",sensor!=null);j.put("fresh",fresh(now));j.put("zeroed",zeroed);j.put("relative_deg",initialized?relative():JSONObject.NULL);j.put("age_ms",at==0?-1:now-at);j.put("mode",mode);j.put("reference",reference);j.put("metric_position",false);}catch(Exception ignored){}return j;}
}
