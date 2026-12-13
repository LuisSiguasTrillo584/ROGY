#pragma once
#include <cstdint>
#include <cstdio>
#include <vector>
#include <map>
#define HIGH 1
#define LOW 0
#define OUTPUT 1
extern uint32_t clockNow;
extern std::map<int,int> pins,duties;
extern std::vector<int> configured;
inline uint32_t millis(){return clockNow;}
inline void delay(int n){clockNow+=n;}
inline void pinMode(int p,int){configured.push_back(p);}
inline void digitalWrite(int p,int v){pins[p]=v;}
inline bool ledcAttachChannel(int,int,int,int){return true;}
inline bool ledcWriteChannel(int c,int v){duties[c]=v;return true;}
inline double ledcSetup(int,int,int){return 15000;}
inline void ledcAttachPin(int,int){}
inline void ledcWrite(int c,int v){duties[c]=v;}
struct SerialStub {void begin(int){} void println(const char*){}};extern SerialStub Serial;
