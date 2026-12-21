@echo off
rem Günlük güncelleme: sadece güncel sezonu çeker, veri\veri.js'i yeniler.
cd /d "%~dp0"
node fetch.mjs --guncel >> guncelle.log 2>&1
node istatistik.mjs >> guncelle.log 2>&1
