package pe.rogy.control;
import java.util.regex.*;
final class SpeechText{static String spoken(String text,String name){return Pattern.compile("(?iu)(?<![\\p{L}\\p{N}_])ROGY(?![\\p{L}\\p{N}_])").matcher(text).replaceAll(Matcher.quoteReplacement(name.trim().isEmpty()?"Rogui":name));}}
