#pragma once
#include <string>
#include <cstdarg>
class BluetoothSerial{public:std::string output,input;bool client=true;bool begin(const char*){return true;}bool hasClient(){return client;}int available(){return input.size();}int read(){char c=input[0];input.erase(0,1);return c;}void println(const char*s){output+=s;output+='\n';}void printf(const char* format,...){char b[256];va_list args;va_start(args,format);vsnprintf(b,sizeof(b),format,args);va_end(args);output+=b;}};
