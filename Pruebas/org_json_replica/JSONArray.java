package org.json;
import java.lang.reflect.Array;
import java.util.*;
public class JSONArray {
 final List<Object> values=new ArrayList<>();
 public JSONArray(){}
 public JSONArray(Collection<?> c){ if(c!=null) for(Object o:c) values.add(JSONObject.wrap(o)); }
 public JSONArray(String json) throws JSONException { Object v=new JSONTokener(json).nextValue(); if(!(v instanceof JSONArray)) throw new JSONException("Value is not a JSONArray"); values.addAll(((JSONArray)v).values); }
 public JSONArray(Object array) throws JSONException { if(!array.getClass().isArray()) throw new JSONException("Not a primitive array: "+array.getClass()); int n=Array.getLength(array); for(int i=0;i<n;i++) put(JSONObject.wrap(Array.get(array,i))); }
 public int length(){ return values.size(); }
 public JSONArray put(boolean v){ values.add(v); return this; }
 public JSONArray put(double v) throws JSONException { values.add(JSON.checkDouble(v)); return this; }
 public JSONArray put(int v){ values.add(v); return this; }
 public JSONArray put(long v){ values.add(v); return this; }
 public JSONArray put(Object v){ values.add(v); return this; }
 public JSONArray put(int index,Object v) throws JSONException { if(v instanceof Number) JSON.checkDouble(((Number)v).doubleValue()); while(values.size()<=index) values.add(null); values.set(index,v); return this; }
 public JSONArray put(int index,int v) throws JSONException { return put(index,(Object)v); }
 public JSONArray put(int index,double v) throws JSONException { return put(index,(Object)v); }
 public JSONArray put(int index,boolean v) throws JSONException { return put(index,(Object)v); }
 public JSONArray put(int index,long v) throws JSONException { return put(index,(Object)v); }
 public boolean isNull(int i){ Object v=opt(i); return v==null||v==JSONObject.NULL; }
 public Object get(int i) throws JSONException { try{ Object v=values.get(i); if(v==null) throw new JSONException("Value at "+i+" is null."); return v; }catch(IndexOutOfBoundsException e){ throw new JSONException("Index "+i+" out of range [0.."+values.size()+")"); } }
 public Object opt(int i){ return i<0||i>=values.size()?null:values.get(i); }
 public Object remove(int i){ return i<0||i>=values.size()?null:values.remove(i); }
 public boolean getBoolean(int i) throws JSONException { Object o=get(i); Boolean r=JSON.toBoolean(o); if(r==null) throw JSON.typeMismatch(i,o,"boolean"); return r; }
 public boolean optBoolean(int i){ return optBoolean(i,false); }
 public boolean optBoolean(int i,boolean f){ Boolean r=JSON.toBoolean(opt(i)); return r!=null?r:f; }
 public double getDouble(int i) throws JSONException { Object o=get(i); Double r=JSON.toDouble(o); if(r==null) throw JSON.typeMismatch(i,o,"double"); return r; }
 public double optDouble(int i){ return optDouble(i,Double.NaN); }
 public double optDouble(int i,double f){ Double r=JSON.toDouble(opt(i)); return r!=null?r:f; }
 public int getInt(int i) throws JSONException { Object o=get(i); Integer r=JSON.toInteger(o); if(r==null) throw JSON.typeMismatch(i,o,"int"); return r; }
 public int optInt(int i){ return optInt(i,0); }
 public int optInt(int i,int f){ Integer r=JSON.toInteger(opt(i)); return r!=null?r:f; }
 public long getLong(int i) throws JSONException { Object o=get(i); Long r=JSON.toLong(o); if(r==null) throw JSON.typeMismatch(i,o,"long"); return r; }
 public long optLong(int i){ return optLong(i,0L); }
 public long optLong(int i,long f){ Long r=JSON.toLong(opt(i)); return r!=null?r:f; }
 public String getString(int i) throws JSONException { Object o=get(i); String r=JSON.toString(o); if(r==null) throw JSON.typeMismatch(i,o,"String"); return r; }
 public String optString(int i){ return optString(i,""); }
 public String optString(int i,String f){ String r=JSON.toString(opt(i)); return r!=null?r:f; }
 public JSONArray getJSONArray(int i) throws JSONException { Object o=get(i); if(o instanceof JSONArray) return (JSONArray)o; throw JSON.typeMismatch(i,o,"JSONArray"); }
 public JSONArray optJSONArray(int i){ Object o=opt(i); return o instanceof JSONArray?(JSONArray)o:null; }
 public JSONObject getJSONObject(int i) throws JSONException { Object o=get(i); if(o instanceof JSONObject) return (JSONObject)o; throw JSON.typeMismatch(i,o,"JSONObject"); }
 public JSONObject optJSONObject(int i){ Object o=opt(i); return o instanceof JSONObject?(JSONObject)o:null; }
 public String join(String sep) throws JSONException { StringBuilder b=new StringBuilder(); for(int i=0;i<values.size();i++){ if(i>0) b.append(sep); JSON.write(b,values.get(i),0,0);} return b.toString(); }
 @Override public String toString(){ try{ StringBuilder b=new StringBuilder(); write(b,0,0); return b.toString(); }catch(JSONException e){ return null; } }
 public String toString(int indent) throws JSONException { StringBuilder b=new StringBuilder(); write(b,indent,0); return b.toString(); }
 void write(StringBuilder out,int indent,int level) throws JSONException { out.append('['); for(int i=0;i<values.size();i++){ if(i>0) out.append(','); JSON.newline(out,indent,level+1); JSON.write(out,values.get(i),indent,level+1);} if(!values.isEmpty()) JSON.newline(out,indent,level); out.append(']'); }
}
