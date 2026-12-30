package io.github.asmblt11.futboltahmin;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.widget.Toast;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * Uygulamanın yeni sürümü yayınlanmışsa sorar, onaylanırsa indirip Android'in kurulum ekranını açar.
 * Android sessiz kuruluma izin vermez: kurulumu kullanıcı onaylar.
 */
class Guncelleme {
    static final String DURUM = "io.github.asmblt11.futboltahmin.KURULUM_DURUMU";
    private static final String YAYIN = "https://github.com/asmblt11/futbol-tahmin/releases/download/apk/";

    private final Activity ekran;
    private boolean soruluyor, iniyor, izinBekliyor;

    Guncelleme(Activity ekran) {
        this.ekran = ekran;
    }

    /** Yayındaki sürüm numarası kuruludan büyükse kullanıcıya sorar. İnternet yoksa sessizce geçer. */
    void denetle() {
        if (soruluyor || iniyor || izinBekliyor) return;
        new Thread(() -> {
            try (InputStream giris = baglan("surum.txt")) {
                ByteArrayOutputStream tampon = new ByteArrayOutputStream();
                kopyala(giris, tampon);
                long yeni = Long.parseLong(new String(tampon.toByteArray(), StandardCharsets.UTF_8).trim());
                if (yeni > kuruluSurum()) ekran.runOnUiThread(this::sor);
            } catch (Exception ignored) { }
        }).start();
    }

    /** "Bilinmeyen uygulama yükleme" izni verilip geri dönülünce indirme kaldığı yerden sürer. */
    void geriDonuldu() {
        if (!izinBekliyor) return;
        izinBekliyor = false;
        if (ekran.getPackageManager().canRequestPackageInstalls()) indir();
    }

    /** Kurulum oturumunun bildirdiği durum: onay ekranını açar ya da hatayı söyler. */
    void durum(Intent bilgi) {
        int kod = bilgi.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (kod == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent onay = bilgi.getParcelableExtra(Intent.EXTRA_INTENT);
            if (onay != null) ekran.startActivity(onay);
        } else if (kod != PackageInstaller.STATUS_SUCCESS && kod != PackageInstaller.STATUS_FAILURE_ABORTED) {
            Toast.makeText(ekran, "Güncelleme kurulamadı", Toast.LENGTH_LONG).show();
        }
    }

    private void sor() {
        if (soruluyor || ekran.isFinishing()) return;
        soruluyor = true;
        new AlertDialog.Builder(ekran)
                .setTitle("Güncelleme gerekli")
                .setMessage("SkorX'in yeni sürümü hazır. Şimdi indirip kurulsun mu?")
                .setPositiveButton("Güncelle", (d, w) -> baslat())
                .setNegativeButton("Daha sonra", null)
                .setOnDismissListener(d -> soruluyor = false)
                .show();
    }

    private void baslat() {
        if (ekran.getPackageManager().canRequestPackageInstalls()) {
            indir();
            return;
        }
        izinBekliyor = true;
        Toast.makeText(ekran, "SkorX için \"Bu kaynaktan izin ver\" seçeneğini aç, sonra geri dön", Toast.LENGTH_LONG).show();
        ekran.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + ekran.getPackageName())));
    }

    private void indir() {
        iniyor = true;
        Toast.makeText(ekran, "Güncelleme indiriliyor…", Toast.LENGTH_LONG).show();
        new Thread(() -> {
            PackageInstaller kurucu = ekran.getPackageManager().getPackageInstaller();
            int no = -1;
            try {
                PackageInstaller.SessionParams ayar = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                ayar.setAppPackageName(ekran.getPackageName()); // yalnız bu uygulamanın üstüne kurulabilir
                no = kurucu.createSession(ayar);
                try (PackageInstaller.Session oturum = kurucu.openSession(no)) {
                    try (InputStream giris = baglan("futbol-tahmin.apk");
                         OutputStream cikis = oturum.openWrite("skorx.apk", 0, -1)) {
                        kopyala(giris, cikis);
                        oturum.fsync(cikis);
                    }
                    Intent donus = new Intent(ekran, ekran.getClass()).setAction(DURUM);
                    int bayrak = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                    oturum.commit(PendingIntent.getActivity(ekran, no, donus, bayrak).getIntentSender());
                }
            } catch (Exception e) {
                if (no >= 0) try { kurucu.abandonSession(no); } catch (Exception ignored) { }
                ekran.runOnUiThread(() -> Toast.makeText(ekran, "Güncelleme indirilemedi", Toast.LENGTH_LONG).show());
            } finally {
                iniyor = false;
            }
        }).start();
    }

    private long kuruluSurum() throws Exception {
        PackageInfo bilgi = ekran.getPackageManager().getPackageInfo(ekran.getPackageName(), 0);
        return Build.VERSION.SDK_INT >= 28 ? bilgi.getLongVersionCode() : bilgi.versionCode;
    }

    private static InputStream baglan(String dosya) throws IOException {
        HttpURLConnection b = (HttpURLConnection) new URL(YAYIN + dosya).openConnection();
        b.setConnectTimeout(15000);
        b.setReadTimeout(30000);
        b.setUseCaches(false);
        if (b.getResponseCode() != 200) throw new IOException("HTTP " + b.getResponseCode());
        return b.getInputStream();
    }

    private static void kopyala(InputStream giris, OutputStream cikis) throws IOException {
        byte[] parca = new byte[65536];
        for (int n; (n = giris.read(parca)) > 0; ) cikis.write(parca, 0, n);
    }
}
