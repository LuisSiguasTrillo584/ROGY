@echo off
setlocal
set "ROGY_JAVA=java.exe"
if defined JAVA_HOME set "ROGY_JAVA=%JAVA_HOME%\bin\java.exe"
"%ROGY_JAVA%" -classpath "%~dp0gradle\wrapper\gradle-wrapper.jar" org.gradle.wrapper.GradleWrapperMain %*
exit /b %ERRORLEVEL%
