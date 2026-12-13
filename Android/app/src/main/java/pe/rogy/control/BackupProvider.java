package pe.rogy.control;
import android.content.*;import android.database.*;import android.net.Uri;import android.os.ParcelFileDescriptor;import android.provider.OpenableColumns;import java.io.*;
/** Read-only temporary URI grants for app-created backups, never arbitrary files. */
public class BackupProvider extends ContentProvider{
 public boolean onCreate(){return true;}private File file(Uri uri)throws FileNotFoundException{if(uri.getPathSegments().size()!=1||!uri.getLastPathSegment().matches("ROGY_[0-9]+\\.rogy\\.zip"))throw new FileNotFoundException();File f=new File(new File(getContext().getCacheDir(),"shared"),uri.getLastPathSegment());if(!f.isFile())throw new FileNotFoundException();return f;}
 public String getType(Uri u){return "application/zip";}public ParcelFileDescriptor openFile(Uri u,String mode)throws FileNotFoundException{if(!"r".equals(mode))throw new FileNotFoundException("Solo lectura");return ParcelFileDescriptor.open(file(u),ParcelFileDescriptor.MODE_READ_ONLY);}
 public Cursor query(Uri u,String[] projection,String selection,String[] args,String order){try{File f=file(u);String[] columns=projection==null?new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE}:projection;MatrixCursor c=new MatrixCursor(columns);Object[] row=new Object[columns.length];for(int i=0;i<columns.length;i++)row[i]=columns[i].equals(OpenableColumns.DISPLAY_NAME)?f.getName():columns[i].equals(OpenableColumns.SIZE)?f.length():null;c.addRow(row);return c;}catch(Exception e){return null;}}
 public Uri insert(Uri u,ContentValues v){throw new UnsupportedOperationException();}public int update(Uri u,ContentValues v,String s,String[] a){throw new UnsupportedOperationException();}public int delete(Uri u,String s,String[] a){throw new UnsupportedOperationException();}
}
