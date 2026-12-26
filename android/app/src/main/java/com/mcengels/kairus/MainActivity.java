package com.mcengels.kairus;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LocalModelPlugin.class);
        registerPlugin(AndroidActionsPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
