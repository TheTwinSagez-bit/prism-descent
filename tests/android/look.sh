#!/bin/bash
# a first look: install, open with the page of this checkout, pictures into the log
export PATH="$ANDROID_HOME/platform-tools:$PATH"; P=io.github.thetwinsagez_bit.prismdescent; mkdir -p out/pics out/web/prism-descent
cp -r index.html manifest.webmanifest sw.js icons dist out/web/prism-descent/
(cd out/web && python3 -m http.server 8080 > /tmp/http.txt 2>&1 &) ; sleep 1
adb reverse tcp:8080 tcp:8080
adb install out/test.apk; adb shell dumpsys package $P | grep -A6 "requested permissions" | tr -d '\r'
shot() { adb exec-out screencap -p > "out/pics/$1.png"; python3 -c "import sys;print('picture',sys.argv[1],__import__('os').path.getsize('out/pics/'+sys.argv[1]+'.png'))" "$1"; }
adb logcat -c; adb shell am start -W -n $P/.MainActivity --es site http://127.0.0.1:8080/prism-descent/ | tr -d '\r'
for t in 2 6 12 25; do sleep $((t / 2 + 1)); shot "start-$t"; done
sleep 10; shot menu
adb logcat -d | grep -i "PrismDescent\|chromium\|AndroidRuntime\|prismdescent" | grep -v "variations\|SurfaceFlinger" | tail -60 | cut -c1-300
cat /tmp/http.txt | tail -20
# offline: nothing answers any more, and the app has no storage
adb reverse --remove-all; adb shell pm clear $P; adb shell am start -W -n $P/.MainActivity --es site http://127.0.0.1:8080/prism-descent/ > /dev/null; sleep 25; shot offline
adb logcat -d | grep "PrismDescent" | tail -5 | cut -c1-300
sudo apt-get install -y -q imagemagick > /dev/null 2>&1 || true
for f in out/pics/*.png; do n=$(basename "$f" .png); convert "$f" -resize 540x -quality 70 "/tmp/$n.jpg" && { echo "PICTURE $n"; base64 -w 3000 "/tmp/$n.jpg"; echo END; }; done
