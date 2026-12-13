package pe.rogy.control;
/** Logical wheel signs, M1 right/front, M2 left/front, M3 left/rear, M4 right/rear. */
final class WheelMix {
 static int[] mix(char direction,int power,double clockwise){int[] signs=signs(direction);double[] values=new double[4];double max=100;for(int n=0;n<4;n++){values[n]=signs[n]*power+(n==0||n==3?-clockwise:clockwise);max=Math.max(max,Math.abs(values[n]));}int[] out=new int[4];for(int n=0;n<4;n++)out[n]=(int)Math.round(values[n]*100/max);return out;}
 static int[] signs(char direction){switch(direction){case 'F':return new int[]{1,1,1,1};case 'B':return new int[]{-1,-1,-1,-1};case 'E':return new int[]{-1,1,1,-1};case 'Q':return new int[]{1,-1,-1,1};case 'R':return new int[]{-1,1,-1,1};case 'L':return new int[]{1,-1,1,-1};default:int[] s=new int[4];if(direction>='1'&&direction<='4')s[direction-'1']=1;else if(direction>='5'&&direction<='8')s[direction-'5']=-1;return s;}}
}
