package com.ss.aistudyguruapp;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Base64;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;

import com.getcapacitor.BridgeActivity;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

public class MainActivity extends BridgeActivity {
    private static final int REQ_RECORD_AUDIO = 4001;
    private static final int REQ_SPEECH_ACTIVITY = 4002;

    private WebView activePrintWebView;
    private TextToSpeech nativeTts;
    private volatile boolean ttsReady = false;
    private volatile String activeSpeakSessionId = "";
    private SpeechRecognizer speechRecognizer;
    private volatile boolean isRecognizerListening = false;
    private String pendingVoiceLangTag = null;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        initNativeTts();

        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.addJavascriptInterface(new NativeDownloadBridge(), "SSNativeDownloader");
            webView.addJavascriptInterface(new NativeVoiceBridge(), "SSNativeVoice");

            webView.setDownloadListener(new DownloadListener() {
                @Override
                public void onDownloadStart(
                    String url,
                    String userAgent,
                    String contentDisposition,
                    String mimetype,
                    long contentLength
                ) {
                    if (url != null && url.startsWith("data:")) {
                        String safeMime = (mimetype != null && !mimetype.isEmpty()) ? mimetype : "application/octet-stream";
                        String ext = safeMime.contains("png") ? ".png"
                            : safeMime.contains("jpeg") || safeMime.contains("jpg") ? ".jpg"
                            : safeMime.contains("msword") ? ".doc"
                            : ".txt";
                        String fileName = "SS_AI_Study_Guru_" + System.currentTimeMillis() + ext;
                        saveDecodedPayload(url, fileName, safeMime, true);
                    } else if (url != null && (url.startsWith("http://") || url.startsWith("https://"))) {
                        try {
                            Intent browserIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                            startActivity(browserIntent);
                        } catch (Exception ignored) {
                        }
                    }
                }
            });
        }
    }

    @Override
    public void onDestroy() {
        try {
            if (speechRecognizer != null) {
                speechRecognizer.cancel();
                speechRecognizer.destroy();
                speechRecognizer = null;
            }
        } catch (Exception ignored) {
        }
        try {
            if (nativeTts != null) {
                nativeTts.stop();
                nativeTts.shutdown();
                nativeTts = null;
            }
        } catch (Exception ignored) {
        }
        super.onDestroy();
    }

    private void initNativeTts() {
        try {
            nativeTts = new TextToSpeech(this, status -> {
                if (status == TextToSpeech.SUCCESS && nativeTts != null) {
                    ttsReady = true;
                    nativeTts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        @Override
                        public void onStart(String utteranceId) {
                            // No-op; WebView tracks active session
                        }

                        @Override
                        public void onDone(String utteranceId) {
                            if (utteranceId != null && utteranceId.endsWith("_FINAL")) {
                                String session = utteranceId.substring(0, utteranceId.length() - 6);
                                dispatchVoiceEvent("ss-tts-end", "{\"sessionId\":" + JSONObject.quote(session) + "}");
                            }
                        }

                        @Override
                        public void onError(String utteranceId) {
                            String session = utteranceId != null && utteranceId.endsWith("_FINAL")
                                ? utteranceId.substring(0, utteranceId.length() - 6)
                                : (utteranceId != null ? utteranceId : "");
                            dispatchVoiceEvent("ss-tts-end", "{\"sessionId\":" + JSONObject.quote(session) + ",\"error\":true}");
                        }
                    });
                }
            });
        } catch (Exception ignored) {
            ttsReady = false;
        }
    }

    private void dispatchVoiceEvent(String eventName, String detailJsonLiteral) {
        runOnUiThread(() -> {
            try {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    String script = "window.dispatchEvent(new CustomEvent(" +
                        JSONObject.quote(eventName) +
                        ", { detail: " + detailJsonLiteral + " }));";
                    getBridge().getWebView().evaluateJavascript(script, null);
                }
            } catch (Exception ignored) {
            }
        });
    }

    private Locale parseLocaleTag(String rawLangTag) {
        String clean = (rawLangTag != null && !rawLangTag.trim().isEmpty()) ? rawLangTag.trim() : "en-IN";
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                Locale loc = Locale.forLanguageTag(clean.replace('_', '-'));
                if (loc != null && loc.getLanguage() != null && !loc.getLanguage().isEmpty()) {
                    return loc;
                }
            }
        } catch (Exception ignored) {
        }
        String[] parts = clean.replace('_', '-').split("-");
        if (parts.length >= 2) {
            return new Locale(parts[0], parts[1]);
        }
        return new Locale(parts[0]);
    }

    private void selectHighestQualityVoice(Locale targetLocale) {
        if (nativeTts == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.LOLLIPOP) return;
        try {
            Set<Voice> voices = nativeTts.getVoices();
            if (voices == null || voices.isEmpty()) return;

            String targetLang = targetLocale.getLanguage() != null ? targetLocale.getLanguage().toLowerCase(Locale.ROOT) : "en";
            String targetCountry = targetLocale.getCountry() != null ? targetLocale.getCountry().toLowerCase(Locale.ROOT) : "";

            Voice bestVoice = null;
            int bestScore = -1;

            for (Voice v : voices) {
                if (v == null || v.getLocale() == null) continue;
                String vLang = v.getLocale().getLanguage().toLowerCase(Locale.ROOT);
                if (!vLang.equals(targetLang)) continue;

                int score = v.getQuality();
                String nameLower = v.getName() != null ? v.getName().toLowerCase(Locale.ROOT) : "";
                String vCountry = v.getLocale().getCountry() != null ? v.getLocale().getCountry().toLowerCase(Locale.ROOT) : "";

                if (!targetCountry.isEmpty() && vCountry.equals(targetCountry)) {
                    score += 500;
                }
                if (nameLower.contains("neural") || nameLower.contains("wavenet") || nameLower.contains("natural")) {
                    score += 400;
                } else if (nameLower.contains("google") || nameLower.contains("network")) {
                    score += 250;
                }
                if (v.getQuality() >= Voice.QUALITY_VERY_HIGH) {
                    score += 300;
                } else if (v.getQuality() >= Voice.QUALITY_HIGH) {
                    score += 150;
                }

                if (score > bestScore) {
                    bestScore = score;
                    bestVoice = v;
                }
            }

            if (bestVoice != null) {
                nativeTts.setVoice(bestVoice);
            }
        } catch (Exception ignored) {
        }
    }

    private List<String> splitTextIntoChunks(String text, int maxLen) {
        List<String> chunks = new ArrayList<>();
        if (text == null || text.trim().isEmpty()) return chunks;

        String remaining = text.trim();
        while (remaining.length() > maxLen) {
            int splitIdx = -1;
            int searchEnd = Math.min(maxLen, remaining.length());
            for (int i = searchEnd - 1; i >= maxLen / 2; i--) {
                char c = remaining.charAt(i);
                if (c == '.' || c == '?' || c == '!' || c == '।' || c == '۔' || c == '\n') {
                    splitIdx = i + 1;
                    break;
                }
            }
            if (splitIdx == -1) {
                splitIdx = remaining.lastIndexOf(' ', searchEnd);
            }
            if (splitIdx <= 0) {
                splitIdx = searchEnd;
            }
            String part = remaining.substring(0, splitIdx).trim();
            if (!part.isEmpty()) chunks.add(part);
            remaining = remaining.substring(splitIdx).trim();
        }
        if (!remaining.isEmpty()) {
            chunks.add(remaining);
        }
        return chunks;
    }

    private void launchSpeechRecognizerIntent(String langTag) {
        try {
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, langTag);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, langTag);
            intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "Bolna shuru karein (S.S AI Study Guru)");
            startActivityForResult(intent, REQ_SPEECH_ACTIVITY);
            dispatchVoiceEvent("ss-voice-start", "{}");
        } catch (Exception ex) {
            isRecognizerListening = false;
            dispatchVoiceEvent("ss-voice-error", "{\"message\":\"Voice recognition is unavailable on this device.\"}");
            dispatchVoiceEvent("ss-voice-end", "{}");
        }
    }

    private void startInlineSpeechRecognizer(String langTag) {
        runOnUiThread(() -> {
            if (!SpeechRecognizer.isRecognitionAvailable(MainActivity.this)) {
                launchSpeechRecognizerIntent(langTag);
                return;
            }

            try {
                if (speechRecognizer != null) {
                    try {
                        speechRecognizer.cancel();
                        speechRecognizer.destroy();
                    } catch (Exception ignored) {
                    }
                    speechRecognizer = null;
                }

                speechRecognizer = SpeechRecognizer.createSpeechRecognizer(MainActivity.this);
                speechRecognizer.setRecognitionListener(new RecognitionListener() {
                    @Override
                    public void onReadyForSpeech(Bundle params) {
                        isRecognizerListening = true;
                        dispatchVoiceEvent("ss-voice-start", "{}");
                    }

                    @Override
                    public void onBeginningOfSpeech() {}

                    @Override
                    public void onRmsChanged(float rmsdB) {}

                    @Override
                    public void onBufferReceived(byte[] buffer) {}

                    @Override
                    public void onEndOfSpeech() {
                        isRecognizerListening = false;
                    }

                    @Override
                    public void onError(int error) {
                        isRecognizerListening = false;
                        // Fallback cleanly to official Google/System Speech Dialog on OEM compatibility errors
                        if (error == SpeechRecognizer.ERROR_CLIENT || error == SpeechRecognizer.ERROR_SERVER || error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY) {
                            launchSpeechRecognizerIntent(langTag);
                            return;
                        }
                        String msg = error == SpeechRecognizer.ERROR_NO_MATCH
                            ? "Awaz samajh nahi aayi — dubara bolen."
                            : error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT
                            ? "Koi awaz record nahi hui — mic par tap karke dubara bolen."
                            : error == SpeechRecognizer.ERROR_NETWORK || error == SpeechRecognizer.ERROR_NETWORK_TIMEOUT
                            ? "Voice recognition ke liye internet check karein."
                            : "Mic error (" + error + ") — dubara koshish karein.";
                        dispatchVoiceEvent("ss-voice-error", "{\"message\":" + JSONObject.quote(msg) + "}");
                        dispatchVoiceEvent("ss-voice-end", "{}");
                    }

                    @Override
                    public void onResults(Bundle results) {
                        isRecognizerListening = false;
                        ArrayList<String> matches = results != null
                            ? results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                            : null;
                        if (matches != null && !matches.isEmpty() && matches.get(0) != null) {
                            dispatchVoiceEvent("ss-voice-result", "{\"text\":" + JSONObject.quote(matches.get(0)) + "}");
                        }
                        dispatchVoiceEvent("ss-voice-end", "{}");
                    }

                    @Override
                    public void onPartialResults(Bundle partialResults) {}

                    @Override
                    public void onEvent(int eventType, Bundle params) {}
                });

                Intent recognizerIntent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                recognizerIntent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                recognizerIntent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, langTag);
                recognizerIntent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, langTag);
                recognizerIntent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
                recognizerIntent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);

                isRecognizerListening = true;
                dispatchVoiceEvent("ss-voice-start", "{}");
                speechRecognizer.startListening(recognizerIntent);
            } catch (Exception ex) {
                isRecognizerListening = false;
                launchSpeechRecognizerIntent(langTag);
            }
        });
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_RECORD_AUDIO) {
            String lang = pendingVoiceLangTag != null ? pendingVoiceLangTag : "en-IN";
            pendingVoiceLangTag = null;
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                startInlineSpeechRecognizer(lang);
            } else {
                dispatchVoiceEvent("ss-voice-error", "{\"message\":\"Microphone permission is required for voice input.\"}");
                dispatchVoiceEvent("ss-voice-end", "{}");
            }
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_SPEECH_ACTIVITY) {
            isRecognizerListening = false;
            if (resultCode == RESULT_OK && data != null) {
                ArrayList<String> matches = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                if (matches != null && !matches.isEmpty() && matches.get(0) != null) {
                    dispatchVoiceEvent("ss-voice-result", "{\"text\":" + JSONObject.quote(matches.get(0)) + "}");
                }
            }
            dispatchVoiceEvent("ss-voice-end", "{}");
        }
    }

    public class NativeVoiceBridge {
        @JavascriptInterface
        public boolean isAvailable() {
            return true;
        }

        @JavascriptInterface
        public String speakText(String text, String langTag, float rate, String sessionId) {
            if (!ttsReady || nativeTts == null) {
                dispatchVoiceEvent("ss-tts-end", "{\"sessionId\":" + JSONObject.quote(sessionId != null ? sessionId : "") + ",\"error\":true}");
                return "ERR_TTS_NOT_READY";
            }
            final String safeText = text != null ? text.trim() : "";
            final String safeSession = (sessionId != null && !sessionId.isEmpty())
                ? sessionId
                : ("tts_" + System.currentTimeMillis());

            if (safeText.isEmpty()) {
                dispatchVoiceEvent("ss-tts-end", "{\"sessionId\":" + JSONObject.quote(safeSession) + "}");
                return "OK_EMPTY";
            }

            activeSpeakSessionId = safeSession;
            runOnUiThread(() -> {
                try {
                    if (nativeTts == null) return;
                    Locale targetLocale = parseLocaleTag(langTag);
                    int langResult = nativeTts.setLanguage(targetLocale);
                    if (langResult == TextToSpeech.LANG_MISSING_DATA || langResult == TextToSpeech.LANG_NOT_SUPPORTED) {
                        nativeTts.setLanguage(new Locale("hi", "IN"));
                    } else {
                        selectHighestQualityVoice(targetLocale);
                    }
                    nativeTts.setSpeechRate(rate >= 0.5f && rate <= 2.0f ? rate : 0.96f);
                    nativeTts.setPitch(1.02f);
                    nativeTts.stop();

                    List<String> chunks = splitTextIntoChunks(safeText, 2800);
                    for (int i = 0; i < chunks.size(); i++) {
                        boolean isLast = (i == chunks.size() - 1);
                        String utteranceId = isLast ? (safeSession + "_FINAL") : (safeSession + "_" + i);
                        nativeTts.speak(
                            chunks.get(i),
                            i == 0 ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD,
                            null,
                            utteranceId
                        );
                    }
                } catch (Exception ex) {
                    dispatchVoiceEvent("ss-tts-end", "{\"sessionId\":" + JSONObject.quote(safeSession) + ",\"error\":true}");
                }
            });
            return "OK";
        }

        @JavascriptInterface
        public void stopSpeaking() {
            activeSpeakSessionId = "";
            runOnUiThread(() -> {
                try {
                    if (nativeTts != null) {
                        nativeTts.stop();
                    }
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public void startVoiceRecognition(String langTag) {
            final String safeLang = (langTag != null && !langTag.trim().isEmpty()) ? langTag.trim() : "en-IN";
            runOnUiThread(() -> {
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO)
                    != PackageManager.PERMISSION_GRANTED) {
                    pendingVoiceLangTag = safeLang;
                    ActivityCompat.requestPermissions(
                        MainActivity.this,
                        new String[]{Manifest.permission.RECORD_AUDIO},
                        REQ_RECORD_AUDIO
                    );
                } else {
                    startInlineSpeechRecognizer(safeLang);
                }
            });
        }

        @JavascriptInterface
        public void stopVoiceRecognition() {
            isRecognizerListening = false;
            runOnUiThread(() -> {
                try {
                    if (speechRecognizer != null) {
                        speechRecognizer.stopListening();
                    }
                } catch (Exception ignored) {
                }
                dispatchVoiceEvent("ss-voice-end", "{}");
            });
        }
    }

    private String sanitizeFileName(String rawName) {
        if (rawName == null || rawName.trim().isEmpty()) {
            return "SS_AI_Study_Guru_" + System.currentTimeMillis() + ".txt";
        }
        return rawName.trim().replaceAll("[^a-zA-Z0-9._-]", "_");
    }

    private String saveDecodedPayload(String payload, String fileName, String mimeType, boolean isBase64) {
        try {
            String safeName = sanitizeFileName(fileName);
            String safeMime = (mimeType != null && !mimeType.trim().isEmpty())
                ? mimeType.split(";")[0].trim()
                : "application/octet-stream";

            byte[] data;
            if (isBase64) {
                String cleanBase64 = payload != null ? payload : "";
                int commaIdx = cleanBase64.indexOf(',');
                if (cleanBase64.startsWith("data:") && commaIdx > -1) {
                    cleanBase64 = cleanBase64.substring(commaIdx + 1);
                }
                data = Base64.decode(cleanBase64, Base64.DEFAULT);
            } else {
                data = (payload != null ? payload : "").getBytes(StandardCharsets.UTF_8);
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver resolver = getContentResolver();
                ContentValues values = new ContentValues();
                values.put(MediaStore.MediaColumns.DISPLAY_NAME, safeName);
                values.put(MediaStore.MediaColumns.MIME_TYPE, safeMime);
                values.put(MediaStore.MediaColumns.IS_PENDING, 1);

                Uri collectionUri;
                String toastMsg;
                if (safeMime.startsWith("image/")) {
                    collectionUri = MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
                    values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/SS AI Study Guru");
                    toastMsg = "Saved to Gallery: " + safeName;
                } else {
                    collectionUri = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
                    values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/SS AI Study Guru");
                    toastMsg = "Saved to Downloads: " + safeName;
                }

                Uri itemUri = resolver.insert(collectionUri, values);
                if (itemUri != null) {
                    try (OutputStream out = resolver.openOutputStream(itemUri)) {
                        if (out != null) {
                            out.write(data);
                            out.flush();
                        }
                    }
                    values.clear();
                    values.put(MediaStore.MediaColumns.IS_PENDING, 0);
                    resolver.update(itemUri, values, null, null);

                    runOnUiThread(() -> Toast.makeText(MainActivity.this, toastMsg, Toast.LENGTH_LONG).show());
                    return "OK:" + itemUri.toString();
                }
            }

            // Fallback for Android 7-9 or OEM MediaStore restrictions: Share/Save via FileProvider
            File exportDir = new File(getCacheDir(), "exports");
            if (!exportDir.exists()) {
                exportDir.mkdirs();
            }
            File outFile = new File(exportDir, safeName);
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                fos.write(data);
                fos.flush();
            }

            Uri contentUri = FileProvider.getUriForFile(
                MainActivity.this,
                getPackageName() + ".fileprovider",
                outFile
            );

            runOnUiThread(() -> {
                Intent shareIntent = new Intent(Intent.ACTION_SEND);
                shareIntent.setType(safeMime);
                shareIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
                shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                startActivity(Intent.createChooser(shareIntent, "Save or Share File"));
            });

            return "OK:" + contentUri.toString();
        } catch (Exception ex) {
            runOnUiThread(() ->
                Toast.makeText(MainActivity.this, "Download failed: " + ex.getMessage(), Toast.LENGTH_SHORT).show()
            );
            return "ERR:" + ex.getMessage();
        }
    }

    public class NativeDownloadBridge {
        @JavascriptInterface
        public String saveFile(String payload, String fileName, String mimeType, boolean isBase64) {
            return saveDecodedPayload(payload, fileName, mimeType, isBase64);
        }

        @JavascriptInterface
        public String printHtmlDocument(String jobName, String htmlContent) {
            final String safeJobName = (jobName != null && !jobName.trim().isEmpty())
                ? jobName.trim()
                : "SS_AI_Study_Guru_Document";
            final String safeHtml = htmlContent != null ? htmlContent : "";

            runOnUiThread(() -> {
                try {
                    WebView printWebView = new WebView(MainActivity.this);
                    WebSettings settings = printWebView.getSettings();
                    settings.setJavaScriptEnabled(false);
                    settings.setAllowFileAccess(false);

                    activePrintWebView = printWebView;

                    printWebView.setWebViewClient(new WebViewClient() {
                        @Override
                        public void onPageFinished(WebView view, String url) {
                            try {
                                PrintManager printManager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                                if (printManager != null) {
                                    PrintDocumentAdapter adapter = view.createPrintDocumentAdapter(safeJobName);
                                    PrintAttributes attributes = new PrintAttributes.Builder()
                                        .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                                        .build();
                                    printManager.print(safeJobName, adapter, attributes);
                                }
                            } catch (Exception ex) {
                                Toast.makeText(
                                    MainActivity.this,
                                    "Print unavailable on this device.",
                                    Toast.LENGTH_SHORT
                                ).show();
                            }
                        }
                    });

                    printWebView.loadDataWithBaseURL(null, safeHtml, "text/html", "UTF-8", null);
                } catch (Exception ex) {
                    Toast.makeText(MainActivity.this, "Print failed: " + ex.getMessage(), Toast.LENGTH_SHORT).show();
                }
            });

            return "OK";
        }
    }
}
