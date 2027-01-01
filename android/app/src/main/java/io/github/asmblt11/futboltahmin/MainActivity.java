package io.github.asmblt11.futboltahmin;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Yayındaki siteyi uygulama olarak açar; site güncellenince uygulama da güncellenir. */
public class MainActivity extends Activity {
    private static final String SITE = "https://asmblt11.github.io/futbol-tahmin/";
    private static final String ALAN = "skorxtr.com"; // sitenin yeni adresi; eski adres buraya yönlenir
    private static final int DOSYA_SEC = 1;
    private static final int DOSYA_KAYDET = 2;
    private static final long TAZELEME = 3 * 60 * 60 * 1000L;

    private WebView web;
    private ValueCallback<Uri[]> secimCevabi;
    private String kaydedilecek;
    private long yuklendi;
    private final Guncelleme guncelleme = new Guncelleme(this);

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(0xFF06080C);
        setContentView(web);

        WebSettings ayar = web.getSettings();
        ayar.setJavaScriptEnabled(true);
        ayar.setDomStorageEnabled(true);   // kupon ve eklenen maçlar telefonda kalır
        web.addJavascriptInterface(new Kopru(), "AndroidKopru");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest istek) {
                Uri adres = istek.getUrl();
                if (bizim(adres)) {
                    onbellekAyari();
                    return false;
                }
                // site dışı bağlantılar tarayıcıda açılır
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, adres));
                } catch (ActivityNotFoundException ignored) { }
                return true;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest istek, WebResourceError hata) {
                if (!istek.isForMainFrame()) return;
                yuklendi = 0;
                String sayfa = "<meta name='viewport' content='width=device-width,initial-scale=1'>"
                        + "<body style='background:#06080c;color:#f4f7fb;font-family:sans-serif;text-align:center;padding:30vh 24px'>"
                        + "<h2>Bağlantı kurulamadı</h2><p>İnternetini kontrol edip tekrar dene.</p>"
                        + "<a href='" + SITE + "' style='color:#c9ff2f;font-size:18px'>Tekrar dene</a></body>";
                view.loadDataWithBaseURL(null, sayfa, "text/html", "utf-8", null);
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cevap, FileChooserParams p) {
                if (secimCevabi != null) secimCevabi.onReceiveValue(null);
                secimCevabi = cevap;
                Intent sec = new Intent(Intent.ACTION_GET_CONTENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("*/*");
                try {
                    startActivityForResult(sec, DOSYA_SEC);
                } catch (ActivityNotFoundException e) {
                    secimCevabi = null;
                    return false;
                }
                return true;
            }
        });

        yukle();
        if (Guncelleme.DURUM.equals(getIntent().getAction())) guncelleme.durum(getIntent());
    }

    /** Kendi sayfamız mı? (eski github.io adresi ya da skorxtr.com) */
    private static boolean bizim(Uri adres) {
        String ev = adres.getHost();
        return adres.toString().startsWith(SITE)
                || "https".equals(adres.getScheme()) && (ALAN.equals(ev) || ("www." + ALAN).equals(ev));
    }

    private void yukle() {
        onbellekAyari();
        yuklendi = SystemClock.elapsedRealtime();
        web.loadUrl(SITE);
        guncelleme.denetle();
    }

    /** İnternet yoksa son yüklenen sayfa ve veriler gösterilir. */
    private void onbellekAyari() {
        ConnectivityManager cm = getSystemService(ConnectivityManager.class);
        NetworkCapabilities ag = cm.getNetworkCapabilities(cm.getActiveNetwork());
        boolean bagli = ag != null && ag.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        web.getSettings().setCacheMode(bagli ? WebSettings.LOAD_DEFAULT : WebSettings.LOAD_CACHE_ELSE_NETWORK);
    }

    @Override
    protected void onResume() {
        super.onResume();
        guncelleme.geriDonuldu();
        // uzun süre arkada kalmışsa günün verisi yenilensin
        if (SystemClock.elapsedRealtime() - yuklendi > TAZELEME) yukle();
    }

    @Override
    protected void onNewIntent(Intent yeni) {
        super.onNewIntent(yeni);
        if (Guncelleme.DURUM.equals(yeni.getAction())) guncelleme.durum(yeni);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onActivityResult(int istek, int sonuc, Intent veri) {
        if (istek == DOSYA_SEC && secimCevabi != null) {
            secimCevabi.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(sonuc, veri));
            secimCevabi = null;
        } else if (istek == DOSYA_KAYDET) {
            if (sonuc == RESULT_OK && veri != null && veri.getData() != null && kaydedilecek != null) {
                try (OutputStream cikis = getContentResolver().openOutputStream(veri.getData())) {
                    cikis.write(kaydedilecek.getBytes(StandardCharsets.UTF_8));
                    Toast.makeText(this, "Yedek kaydedildi", Toast.LENGTH_SHORT).show();
                } catch (Exception e) {
                    Toast.makeText(this, "Kaydedilemedi", Toast.LENGTH_LONG).show();
                }
            }
            kaydedilecek = null;
        }
    }

    /** Sitedeki "JSON olarak indir" düğmesi uygulamada bunu çağırır. */
    private class Kopru {
        @JavascriptInterface
        public void kaydet(String ad, String icerik) {
            runOnUiThread(() -> {
                kaydedilecek = icerik;
                Intent yeni = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("application/json")
                        .putExtra(Intent.EXTRA_TITLE, ad);
                try {
                    startActivityForResult(yeni, DOSYA_KAYDET);
                } catch (ActivityNotFoundException e) {
                    Toast.makeText(MainActivity.this, "Dosya kaydedilemiyor", Toast.LENGTH_LONG).show();
                }
            });
        }
    }
}
