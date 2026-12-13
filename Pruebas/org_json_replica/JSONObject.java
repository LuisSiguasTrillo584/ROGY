package org.json;
import java.util.*;
public class JSONObject {
 public static final Object NULL=new Object(){ @Override public boolean equals(Object o){return o==this||o==null;} @Override public int hashCode(){return 0;} @Override public String toString(){return "null";} };
 final LinkedHashMap<String,Object> map=new LinkedHashMap<>();
 public JSONObject(){}
 public JSONObject(String json) throws JSONException { Object v=new JSONTokener(json).nextValue(); if(!(v instanceof JSONObject)) throw new JSONException("Value is not a JSONObject"); map.putAll(((JSONObject)v).map); }
 public JSONObject(Map<?,?> m){ for(Map.Entry<?,?> e:m.entrySet()) if(e.getKey()!=null) map.put(String.valueOf(e.getKey()),wrap(e.getValue())); }
 public JSONObject(JSONObject copyFrom,String[] names) throws JSONException { for(String n:names){Object v=copyFrom.opt(n); if(v!=null) map.put(n,v);} }
 public int length(){return map.size();}
 static String checkName(String name) throws JSONException { if(name==null) throw new JSONException("Names must be non-null"); return name; }
 public JSONObject put(String name,boolean v) throws JSONException { map.put(checkName(name),v); return this; }
 public JSONObject put(String name,double v) throws JSONException { map.put(checkName(name),JSON.checkDouble(v)); return this; }
 public JSONObject put(String name,int v) throws JSONException { map.put(checkName(name),v); return this; }
 public JSONObject put(String name,long v) throws JSONException { map.put(checkName(name),v); return this; }
 public JSONObject put(String name,Object v) throws JSONException { if(v==null){map.remove(name);return this;} if(v instanceof Number) JSON.checkDouble(((Number)v).doubleValue()); map.put(checkName(name),v); return this; }
 public JSONObject putOpt(String name,Object v) throws JSONException { if(name==null||v==null) return this; return put(name,v); }
 public Object remove(String name){ return map.remove(name); }
 public boolean isNull(String name){ Object v=map.get(name); return v==null||v==NULL; }
 public boolean has(String name){ return map.containsKey(name); }
 public Object get(String name) throws JSONException { Object r=map.get(name); if(r==null) throw new JSONException("No value for "+name); return r; }
 public Object opt(String name){ return map.get(name); }
 public boolean getBoolean(String n) throws JSONException { Object o=get(n); Boolean r=JSON.toBoolean(o); if(r==null) throw JSON.typeMismatch(n,o,"boolean"); return r; }
 public boolean optBoolean(String n){ return optBoolean(n,false); }
 public boolean optBoolean(String n,boolean f){ Boolean r=JSON.toBoolean(opt(n)); return r!=null?r:f; }
 public double getDouble(String n) throws JSONException { Object o=get(n); Double r=JSON.toDouble(o); if(r==null) throw JSON.typeMismatch(n,o,"double"); return r; }
 public double optDouble(String n){ return optDouble(n,Double.NaN); }
 public double optDouble(String n,double f){ Double r=JSON.toDouble(opt(n)); return r!=null?r:f; }
 public int getInt(String n) throws JSONException { Object o=get(n); Integer r=JSON.toInteger(o); if(r==null) throw JSON.typeMismatch(n,o,"int"); return r; }
 public int optInt(String n){ return optInt(n,0); }
 public int optInt(String n,int f){ Integer r=JSON.toInteger(opt(n)); return r!=null?r:f; }
 public long getLong(String n) throws JSONException { Object o=get(n); Long r=JSON.toLong(o); if(r==null) throw JSON.typeMismatch(n,o,"long"); return r; }
 public long optLong(String n){ return optLong(n,0L); }
 public long optLong(String n,long f){ Long r=JSON.toLong(opt(n)); return r!=null?r:f; }
 public String getString(String n) throws JSONException { Object o=get(n); String r=JSON.toString(o); if(r==null) throw JSON.typeMismatch(n,o,"String"); return r; }
 public String optString(String n){ return optString(n,""); }
 public String optString(String n,String f){ String r=JSON.toString(opt(n)); return r!=null?r:f; }
 public JSONArray getJSONArray(String n) throws JSONException { Object o=get(n); if(o instanceof JSONArray) return (JSONArray)o; throw JSON.typeMismatch(n,o,"JSONArray"); }
 public JSONArray optJSONArray(String n){ Object o=opt(n); return o instanceof JSONArray?(JSONArray)o:null; }
 public JSONObject getJSONObject(String n) throws JSONException { Object o=get(n); if(o instanceof JSONObject) return (JSONObject)o; throw JSON.typeMismatch(n,o,"JSONObject"); }
 public JSONObject optJSONObject(String n){ Object o=opt(n); return o instanceof JSONObject?(JSONObject)o:null; }
 public Iterator<String> keys(){ return new ArrayList<>(map.keySet()).iterator(); }
 public Set<String> keySet(){ return map.keySet(); }
 public JSONArray names(){ return map.isEmpty()?null:new JSONArray(new ArrayList<>(map.keySet())); }
 @Override public String toString(){ try{ StringBuilder b=new StringBuilder(); write(b,0,0); return b.toString(); }catch(JSONException e){ return null; } }
 public String toString(int indent) throws JSONException { StringBuilder b=new StringBuilder(); write(b,indent,0); return b.toString(); }
 void write(StringBuilder out,int indent,int level) throws JSONException { out.append('{'); boolean first=true; for(Map.Entry<String,Object> e:map.entrySet()){ if(!first) out.append(','); first=false; JSON.newline(out,indent,level+1); out.append(quote(e.getKey())).append(indent>0?": ":":"); JSON.write(out,e.getValue(),indent,level+1);} if(!first) JSON.newline(out,indent,level); out.append('}'); }
 public static String numberToString(Number n) throws JSONException { return JSON.numberToString(n); }
 public static String quote(String data){ if(data==null) return "\"\""; StringBuilder b=new StringBuilder("\""); for(int i=0;i<data.length();i++){ char c=data.charAt(i); switch(c){ case '"': case '\\': case '/': b.append('\\').append(c); break; case '\t': b.append("\\t"); break; case '\b': b.append("\\b"); break; case '\n': b.append("\\n"); break; case '\r': b.append("\\r"); break; case '\f': b.append("\\f"); break; default: if(c<=0x1F) b.append(String.format("\\u%04x",(int)c)); else b.append(c);} } return b.append('"').toString(); }
 public static Object wrap(Object o){ if(o==null) return NULL; if(o instanceof JSONArray||o instanceof JSONObject||o==NULL) return o; try{ if(o instanceof Collection) return new JSONArray((Collection<?>)o); if(o.getClass().isArray()) return new JSONArray(o); if(o instanceof Map) return new JSONObject((Map<?,?>)o); if(o instanceof Boolean||o instanceof Byte||o instanceof Character||o instanceof Double||o instanceof Float||o instanceof Integer||o instanceof Long||o instanceof Short||o instanceof String) return o; }catch(Exception ignored){} return null; }
}
