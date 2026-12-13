"""Usage: python Pruebas/run_tests.py /path/to/org-json.jar   (ROGY 4.8)
Requires JDK17+, Node.js (croquis) and g++ (firmware). Browser test additionally uses the local toolchain described in browser_test.py.
4.7: if g++ is missing, the firmware checks are reported as SKIPPED (not passed) and the script ends with exit code 3
after running everything else, as CLAUDE.md asks: report it and do not skip the other tests.
"""
from pathlib import Path
import subprocess,sys,tempfile,os,shutil
root=Path(__file__).resolve().parents[1]; src=root/'Android/app/src/main/java/pe/rogy/control'; tests=root/'Pruebas'; json=Path(sys.argv[1]).resolve()
gxx=shutil.which('g++'); skipped=[]
vcvars=next((str(p) for p in Path(r'C:/Program Files/Microsoft Visual Studio').glob('*/*/VC/Auxiliary/Build/vcvars64.bat')),None) if os.name=='nt' else None
with tempfile.TemporaryDirectory() as temp:
 # 4.7 · núcleo del croquis (Node). Deja la misión generada para que Release47Tests la valide con el código Java real.
 fixture=str(Path(temp)/'croquis_fixture.json')
 subprocess.run(['node',str(tests/'croquis_core_test.js'),fixture],check=True)
 subprocess.run(['java','-m','jdk.compiler/com.sun.tools.javac.Main','-cp',str(json),'-d',temp,*[str(src/(name+'.java')) for name in ['RouteBook','DirectEngine','MissionController','VisitorServer','BackupArchive','SpeechText','WheelMix','HeadingHold','MissionPlan','BookEditor','TrainingSession','EditPolicy','FaultLog','HeadingAccumulator','ExternalLinks']],str(tests/'java/pe/rogy/control/DirectTests.java')],check=True)
 subprocess.run(['java','-cp',temp+os.pathsep+str(json),'pe.rogy.control.DirectTests'],check=True)
 subprocess.run(['java','-m','jdk.compiler/com.sun.tools.javac.Main','-cp',temp+os.pathsep+str(json),'-d',temp,str(tests/'java/pe/rogy/control/UpgradeTests.java'),str(tests/'java/pe/rogy/control/HeadingTests.java'),str(tests/'java/pe/rogy/control/MissionSequenceTests.java'),str(tests/'java/pe/rogy/control/EditorTrialTests.java'),str(tests/'java/pe/rogy/control/HeadingAccumulatorTests.java'),str(tests/'java/pe/rogy/control/Release45Tests.java'),str(tests/'java/pe/rogy/control/Release46Tests.java'),str(tests/'java/pe/rogy/control/Release47Tests.java'),str(tests/'java/pe/rogy/control/Release48Tests.java'),str(tests/'java/pe/rogy/control/Release49Tests.java')],check=True)
 subprocess.run(['java','-cp',temp+os.pathsep+str(json),'pe.rogy.control.UpgradeTests'],check=True)
 subprocess.run(['java','-cp',temp+os.pathsep+str(json),'pe.rogy.control.HeadingTests'],check=True)
 subprocess.run(['java','-cp',temp+os.pathsep+str(json),'pe.rogy.control.HeadingAccumulatorTests'],check=True)
 subprocess.run(['java','-cp',temp+os.pathsep+str(json),'pe.rogy.control.Release45Tests'],check=True)
 subprocess.run(['java','-cp',temp+os.pathsep+str(json),'pe.rogy.control.Release46Tests'],check=True)
 subprocess.run(['java','-cp',temp+os.pathsep+str(json),'pe.rogy.control.Release47Tests',fixture],check=True)
 subprocess.run(['java','-cp',temp+os.pathsep+str(json),'pe.rogy.control.Release48Tests'],check=True)
 # 4.9.2 · si Pruebas/ui49_test.py dejó el libro del piso 6, también se valida con el código Java real
 subprocess.run(['java','-cp',temp+os.pathsep+str(json),'pe.rogy.control.Release49Tests',*([str(root/'build/piso6_book.json')] if (root/'build/piso6_book.json').exists() else [])],check=True)
 subprocess.run(['java','-cp',temp+os.pathsep+str(json),'pe.rogy.control.MissionSequenceTests'],check=True)
 subprocess.run(['java','-cp',temp+os.pathsep+str(json),'pe.rogy.control.EditorTrialTests'],check=True)
 subprocess.run(['java','-m','jdk.compiler/com.sun.tools.javac.Main','-d',temp,*[str(f) for f in (tests/'bt_stubs').rglob('*.java')],str(src/'DirectBluetooth.java'),str(tests/'java/pe/rogy/control/BluetoothTest.java'),str(tests/'java/pe/rogy/control/ProtocolIntegrationTest.java')],check=True)
 subprocess.run(['java','-cp',temp,'pe.rogy.control.BluetoothTest'],check=True)
 for v in [2,3]:
  if not gxx:
   # 4.9.13 · sin g++, en Windows se compila con Visual Studio (cl.exe) si está instalado
   if vcvars:
    binary=str(Path(temp)/f'firmware_{v}.exe');bat=Path(temp)/f'fw_{v}.bat'
    bat.write_text(f'@echo off\r\ncall "{vcvars}" >nul 2>nul\r\ncl /nologo /std:c++17 /EHsc /DESP_ARDUINO_VERSION_MAJOR={v} /DCONFIG_BT_ENABLED=1 /DCONFIG_BLUEDROID_ENABLED=1 /DCONFIG_BT_SPP_ENABLED=1 /I "{tests/"esp32_stubs"}" "{tests/"firmware_test.cpp"}" /Fo"{temp}\\\\" /Fe"{binary}" >nul\r\n',encoding='utf-8')
    subprocess.run(['cmd','/c',str(bat)],check=True);subprocess.run([binary],check=True);continue
   skipped.append(f'firmware nucleo {v}.x');continue
  binary=str(Path(temp)/f'firmware_{v}')
  subprocess.run(['g++','-std=c++17',f'-DESP_ARDUINO_VERSION_MAJOR={v}','-DCONFIG_BT_ENABLED=1','-DCONFIG_BLUEDROID_ENABLED=1','-DCONFIG_BT_SPP_ENABLED=1','-I'+str(tests/'esp32_stubs'),str(tests/'firmware_test.cpp'),'-o',binary],check=True)
  subprocess.run([binary],check=True)

# Run the native Android Bluetooth controller against the real sketch parser/motor logic.
if gxx:
 with tempfile.TemporaryDirectory() as temp:
  binary=str(Path(temp)/'firmware_bridge')
  subprocess.run(['g++','-std=c++17','-DCONFIG_BT_ENABLED=1','-DCONFIG_BLUEDROID_ENABLED=1','-DCONFIG_BT_SPP_ENABLED=1','-I'+str(tests/'esp32_stubs'),str(tests/'firmware_bridge.cpp'),'-o',binary],check=True)
  subprocess.run(['java','-m','jdk.compiler/com.sun.tools.javac.Main','-d',temp,*[str(f) for f in (tests/'bt_stubs').rglob('*.java')],str(src/'DirectBluetooth.java'),str(tests/'java/pe/rogy/control/ProtocolIntegrationTest.java')],check=True)
  subprocess.run(['java','-Drogy.firmware='+binary,'-cp',temp,'pe.rogy.control.ProtocolIntegrationTest'],check=True)
else:
 skipped.append('integracion app-firmware (firmware_bridge)')
if skipped:
 print('OMITIDO (no paso: falta g++):',', '.join(skipped));print('INCOMPLETO: instala g++ (MSYS2/MinGW) o compila esas pruebas con MSVC.');sys.exit(3)
print('TODO EN PASS')
