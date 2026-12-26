package com.mcengels.kairus;

import android.app.AlertDialog;
import android.os.Build;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LocalModelPlugin.class);
        registerPlugin(AndroidActionsPlugin.class);
        if (Build.VERSION.SDK_INT >= 26) bridgeBuilder.addWebViewListener(new WebViewListener() {
            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                // A terminated renderer cannot be reloaded. Capacitor destroys it on detach.
                if (view.getParent() instanceof ViewGroup parent) parent.removeView(view);
                if (!isFinishing() && !isDestroyed()) {
                    new AlertDialog.Builder(MainActivity.this, android.R.style.Theme_Material_Dialog_Alert)
                        .setTitle("Volver a abrir Kairus")
                        .setMessage(detail.didCrash()
                            ? "Android System WebView se cerró. Si vuelve a ocurrir, actualiza ese componente en Google Play. Los movimientos guardados siguen en este dispositivo."
                            : "Android cerró la vista para liberar memoria. Puedes volver a abrir tu registro.")
                        .setPositiveButton("Reintentar", (dialog, which) -> recreate())
                        .setNegativeButton("Cerrar", (dialog, which) -> finish())
                        .setOnCancelListener(dialog -> finish())
                        .show();
                }
                return true;
            }
        });
        super.onCreate(savedInstanceState);
    }
}
