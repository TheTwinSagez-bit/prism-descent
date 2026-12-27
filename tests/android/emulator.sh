#!/bin/bash
# starts an Android emulator without a window on a Linux machine with KVM: emulator.sh <api level> <google_apis|google_apis_playstore> <x86|x86_64> [device]
set -e
API=$1 KIND=$2 ABI=$3 DEVICE=${4:-pixel_6}; IMG="system-images;android-$API;$KIND;$ABI"
S="$ANDROID_HOME/cmdline-tools/latest/bin"
# (both tools have to look for the device in the same folder: GitHub's machines set XDG_CONFIG_HOME, which only one of them follows)
export ANDROID_USER_HOME="$HOME/.android" ANDROID_AVD_HOME="$HOME/.android/avd"; mkdir -p "$ANDROID_AVD_HOME"
sorry() { echo "the emulator did not start: $1"; tail -40 /tmp/emulator.txt; exit 1; }
if [ -e /dev/kvm ] && ! [ -w /dev/kvm ]; then
  echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm4all.rules > /dev/null
  sudo udevadm control --reload-rules; sudo udevadm trigger --name-match=kvm; sleep 1
fi
ls -l /dev/kvm || true
yes 2> /dev/null | "$S/sdkmanager" --install "$IMG" emulator platform-tools > /tmp/sdkmanager.txt 2>&1 || { tail -5 /tmp/sdkmanager.txt; exit 1; }
echo no | "$S/avdmanager" create avd --force -n t -k "$IMG" -d "$DEVICE" > /tmp/avd.txt 2>&1 || { cat /tmp/avd.txt; exit 1; }
printf 'hw.keyboard=no\nhw.ramSize=4096\nhw.cpu.ncore=4\ndisk.dataPartition.size=6G\n' >> "$ANDROID_AVD_HOME/t.avd/config.ini"
# (a system with the Play Store lets in only the key it is started with: that key has to be there before)
export PATH="$ANDROID_HOME/platform-tools:$PATH"; adb start-server > /dev/null 2>&1 || true; for _ in 1 2 3 4 5; do [ -s "$ANDROID_USER_HOME/adbkey.pub" ] && break; sleep 1; done
nohup "$ANDROID_HOME/emulator/emulator" -avd t -no-window -no-audio -no-boot-anim -no-snapshot -no-metrics -gpu swiftshader_indirect -camera-back none -camera-front none > /tmp/emulator.txt 2>&1 &
E=$!; T0=$(date +%s)
until [ "$(timeout 10 adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; do
  sleep 2; kill -0 $E 2>/dev/null || sorry "it ended"; [ $(( $(date +%s) - T0 )) -lt 420 ] || sorry "seven minutes"
done
adb shell settings put global window_animation_scale 0; adb shell settings put global transition_animation_scale 0; adb shell settings put global animator_duration_scale 0
adb shell svc power stayon true; adb shell input keyevent 82
# (a slow machine: the system's own apps are late at times, and the question whether to close them would lie over everything)
adb shell settings put global hide_error_dialogs 1; adb shell settings put secure show_first_crash_dialog_dev_option 0
# Back is a gesture from the edge, as on most phones today (before the app starts: the switch makes every window anew)
[ "${API%%.*}" -ge 29 ] && adb shell cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.gestural || true
# the first minute after a start is full of work of its own: until that has died down
for _ in $(seq 40); do L=$(adb shell cat /proc/loadavg | cut -d. -f1); [ "${L:-9}" -lt 4 ] && break; sleep 3; done; echo "load $(adb shell cat /proc/loadavg | tr -d '\r')"
echo "Android $(adb shell getprop ro.build.version.release | tr -d '\r') (API $API, $KIND) after $(( $(date +%s) - T0 )) s; build type $(adb shell getprop ro.build.type | tr -d '\r')"
echo "WebView: $(adb shell dumpsys webviewupdate 2>/dev/null | grep -m1 'Current WebView package' | tr -d '\r')"
echo "Chrome: $(adb shell dumpsys package com.android.chrome 2>/dev/null | grep -m1 versionName | tr -d '\r ')"
adb shell wm size; adb shell wm density
