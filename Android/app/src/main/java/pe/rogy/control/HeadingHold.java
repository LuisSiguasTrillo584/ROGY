package pe.rogy.control;
/** Bounded proportional heading feedback, soft output and no integral windup. */
final class HeadingHold {
 final double reference,gain,limit;double error,correction;
 HeadingHold(double start,double kp,double max,int base){reference=start;gain=kp;limit=Math.min(max,base*.5);}
 double update(double yaw,long dt)throws Exception{if(!Double.isFinite(yaw))throw new Exception("Lectura de rumbo inválida");error=reference-yaw;while(error>180)error-=360;while(error<=-180)error+=360;if(Math.abs(error)>30)throw new Exception("Desvío mayor de 30°. Revisa sentido del giroscopio y ruedas antes de repetir");double desired=Math.abs(error)<=.6?0:Math.max(-limit,Math.min(limit,error*gain));double change=40*Math.max(0,Math.min(120,dt))/1000.;correction+=Math.max(-change,Math.min(change,desired-correction));return correction;}
}
