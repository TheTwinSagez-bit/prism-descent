#!/bin/bash
# starts an Android emulator without a window on a Linux machine with KVM: emulator.sh <api level> <google_apis|google_apis_playstore> <x86|x86_64> [device]
set -e
API=$1 KIND=$2 ABI=$3 DEVICE=${4:-pixel_6}; IMG="system-images;android-$API;$KIND;$ABI"
S="$ANDROID_HOME/cmdline-tools/latest/bin"
if [ -e /dev/kvm ] && ! [ -w /dev/kvm ]; then
  echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm4all.rules > /dev/null
  sudo udevadm control --reload-rules; sudo udevadm trigger --name-match=kvm; sleep 1
fi
yes | "$S/sdkmanager" --install "$IMG" emulator platform-tools > /tmp/sdkmanager.txt 2>&1 || { tail -5 /tmp/sdkmanager.txt; exit 1; }
echo no | "$S/avdmanager" create avd --force -n t -k "$IMG" -d "$DEVICE" > /dev/null
A=$HOME/.android/avd/t.avd/config.ini; [ -f "$A" ] || A=$HOME/.config/.android/avd/t.avd/config.ini
printf 'hw.keyboard=no\nhw.ramSize=4096\nhw.cpu.ncore=4\ndisk.dataPartition.size=6G\n' >> "$A"
nohup "$ANDROID_HOME/emulator/emulator" -avd t -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -camera-back none -camera-front none > /tmp/emulator.txt 2>&1 &
export PATH="$ANDROID_HOME/platform-tools:$PATH"
T0=$(date +%s); timeout 300 adb wait-for-device
until [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; do sleep 2; if [ $(( $(date +%s) - T0 )) -gt 420 ]; then echo "the emulator did not start"; tail -20 /tmp/emulator.txt; exit 1; fi; done
adb shell settings put global window_animation_scale 0; adb shell settings put global transition_animation_scale 0; adb shell settings put global animator_duration_scale 0
adb shell svc power stayon true; adb shell input keyevent 82
echo "Android $(adb shell getprop ro.build.version.release | tr -d '\r') (API $API, $KIND) after $(( $(date +%s) - T0 )) s; build type $(adb shell getprop ro.build.type | tr -d '\r')"
echo "WebView: $(adb shell dumpsys webviewupdate 2>/dev/null | grep -m1 'Current WebView package' | tr -d '\r')"
echo "Chrome: $(adb shell dumpsys package com.android.chrome 2>/dev/null | grep -m1 versionName | tr -d '\r ')"
adb shell wm size; adb shell wm density
