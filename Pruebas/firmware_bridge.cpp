#include "esp32_stubs/Arduino.h"
#include <chrono>
#include <poll.h>
#include <unistd.h>
#include <iostream>
uint32_t clockNow=1000;std::map<int,int> pins,duties;std::vector<int> configured;SerialStub Serial;
#include "../ESP32/ROGY_Directo_BT/ROGY_Directo_BT.ino"
int main(){setup();auto start=std::chrono::steady_clock::now();for(;;){clockNow=1000+std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now()-start).count();struct pollfd fd={0,POLLIN,0};int n=poll(&fd,1,5);if(n>0&&(fd.revents&POLLIN)){char b[64];int count=read(0,b,64);if(count<=0)break;BT.input.append(b,count);}if(n>0&&(fd.revents&POLLHUP))break;loop();if(!BT.output.empty()){std::cout<<BT.output<<std::flush;BT.output.clear();}}stopAll();}
