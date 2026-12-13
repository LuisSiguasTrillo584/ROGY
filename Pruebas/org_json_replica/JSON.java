package org.json;
/** Test-only replica of Android's org.json coercion rules. */
final class JSON {
 static double checkDouble(double d) throws JSONException { if(Double.isInfinite(d)||Double.isNaN(d)) throw new JSONException("Forbidden numeric value: "+d); return d; }
 static Boolean toBoolean(Object v){ if(v instanceof Boolean) return (Boolean)v; if(v instanceof String){String s=(String)v; if("true".equalsIgnoreCase(s))return true; if("false".equalsIgnoreCase(s))return false;} return null; }
 static Double toDouble(Object v){ if(v instanceof Double) return (Double)v; if(v instanceof Number) return ((Number)v).doubleValue(); if(v instanceof String){ try{return Double.valueOf((String)v);}catch(NumberFormatException e){} } return null; }
 static Integer toInteger(Object v){ if(v instanceof Integer) return (Integer)v; if(v instanceof Number) return ((Number)v).intValue(); if(v instanceof String){ try{return (int)Double.parseDouble((String)v);}catch(NumberFormatException e){} } return null; }
 static Long toLong(Object v){ if(v instanceof Long) return (Long)v; if(v instanceof Number) return ((Number)v).longValue(); if(v instanceof String){ try{return (long)Double.parseDouble((String)v);}catch(NumberFormatException e){} } return null; }
 static String toString(Object v){ if(v instanceof String) return (String)v; if(v!=null) return String.valueOf(v); return null; }
 static JSONException typeMismatch(Object name,Object actual,String req){ return new JSONException(actual==null?"Value at "+name+" is null.":"Value "+actual+" at "+name+" of type "+actual.getClass().getName()+" cannot be converted to "+req); }
 static String numberToString(Number n) throws JSONException { if(n==null) throw new JSONException("Number must be non-null"); double d=n.doubleValue(); checkDouble(d); if(n.equals((long)d)) return Long.toString((long)d); if((n instanceof Double||n instanceof Float) && d==(long)d && Math.abs(d)<1e15) return Long.toString((long)d); return n.toString(); }
 static void write(StringBuilder out,Object v,int indent,int level) throws JSONException {
  if(v==null||v==JSONObject.NULL){out.append("null");return;}
  if(v instanceof JSONObject){((JSONObject)v).write(out,indent,level);return;}
  if(v instanceof JSONArray){((JSONArray)v).write(out,indent,level);return;}
  if(v instanceof Boolean){out.append(v);return;}
  if(v instanceof Number){out.append(numberToString((Number)v));return;}
  out.append(JSONObject.quote(v.toString()));
 }
 static void newline(StringBuilder out,int indent,int level){ if(indent<=0)return; out.append('\n'); for(int i=0;i<indent*level;i++)out.append(' '); }
}
