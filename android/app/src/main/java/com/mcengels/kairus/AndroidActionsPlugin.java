package com.mcengels.kairus;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.CalendarContract;
import android.view.HapticFeedbackConstants;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.util.Calendar;

@CapacitorPlugin(name = "AndroidActions")
public class AndroidActionsPlugin extends Plugin {
    private static final String DRIVE = "com.google.android.apps.docs";
    private static final String SHEETS = "com.google.android.apps.docs.editors.sheets";
    private static final String CALENDAR = "com.google.android.calendar";

    @Override
    public void load() {
        File[] files = new File(getContext().getCacheDir(), "exports").listFiles();
        if (files != null) {
            long cutoff = System.currentTimeMillis() - 86_400_000L;
            for (File file : files) if (file.isFile() && file.lastModified() < cutoff) file.delete();
        }
    }

    @PluginMethod
    public void feedback(PluginCall call) {
        boolean success = call.getBoolean("success", false);
        getActivity().runOnUiThread(() -> {
            getBridge().getWebView().performHapticFeedback(success && Build.VERSION.SDK_INT >= 30
                ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.KEYBOARD_TAP);
            call.resolve();
        });
    }

    // Only a single Kairus-generated export gets temporary, read-only access.
    @PluginMethod
    public void openFile(PluginCall call) {
        String name = call.getString("name", "");
        boolean drive = name.matches("Kairus-copia-\\d{4}-\\d{2}-\\d{2}\\.kairus");
        if (!drive && !name.matches("Kairus-informe-\\d{4}-\\d{2}-\\d{2}\\.xlsx")) {
            call.reject("Nombre de archivo no válido."); return;
        }
        File file = new File(new File(getContext().getCacheDir(), "exports"), name);
        if (!file.isFile()) { call.reject("No se encontró el archivo."); return; }
        Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
        Intent intent;
        if (drive) {
            intent = new Intent(Intent.ACTION_SEND).setType("application/octet-stream")
                .putExtra(Intent.EXTRA_STREAM, uri).putExtra(Intent.EXTRA_TITLE, name);
        } else {
            intent = new Intent(Intent.ACTION_VIEW).setDataAndType(uri,
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        }
        intent.setClipData(ClipData.newRawUri(name, uri));
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        launch(call, intent, drive ? DRIVE : SHEETS, drive ? "Guardar copia con" : "Abrir informe con");
    }

    @PluginMethod
    public void calendar(PluginCall call) {
        String time = call.getString("time", "");
        if (!time.matches("([01]\\d|2[0-3]):[0-5]\\d")) { call.reject("Hora no válida."); return; }
        Calendar start = Calendar.getInstance();
        start.set(Calendar.HOUR_OF_DAY, Integer.parseInt(time.substring(0, 2)));
        start.set(Calendar.MINUTE, Integer.parseInt(time.substring(3)));
        start.set(Calendar.SECOND, 0);
        start.set(Calendar.MILLISECOND, 0);
        if (start.getTimeInMillis() <= System.currentTimeMillis()) start.add(Calendar.DAY_OF_MONTH, 1);
        Intent intent = new Intent(Intent.ACTION_INSERT).setData(CalendarContract.Events.CONTENT_URI)
            .putExtra(CalendarContract.Events.TITLE, "Registrar mis gastos en Kairus")
            .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, start.getTimeInMillis())
            .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, start.getTimeInMillis() + 300000L)
            .putExtra(CalendarContract.Events.RRULE, "FREQ=DAILY")
            .putExtra(CalendarContract.Events.AVAILABILITY, CalendarContract.Events.AVAILABILITY_FREE);
        launch(call, intent, CALENDAR, "Añadir recordatorio con");
    }

    private void launch(PluginCall call, Intent intent, String target, String title) {
        getActivity().runOnUiThread(() -> {
            JSObject result = new JSObject();
            try {
                getActivity().startActivity(intent.setPackage(target));
                result.put("chooser", false);
            } catch (ActivityNotFoundException | SecurityException missing) {
                try {
                    getActivity().startActivity(Intent.createChooser(intent.setPackage(null), title));
                    result.put("chooser", true);
                } catch (ActivityNotFoundException | SecurityException error) {
                    call.reject("Instala una aplicación compatible para continuar."); return;
                }
            }
            call.resolve(result);
        });
    }
}
