package com.cocuberobot.mb;

import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.os.Bundle;
import android.os.Build;
import android.view.WindowManager;
import android.view.View;
import android.graphics.Rect;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private int lastVisibleHeight = -1;
    private int lastViewportHeight = -1;
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(UsbSerialPlugin.class);
        registerPlugin(CoCubeFilePickerPlugin.class);
        registerPlugin(CoCubeWindowInsetsPlugin.class);
        super.onCreate(savedInstanceState);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            getWindow().getAttributes().layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }

        // Fullscreen/edge-to-edge WebViews may keep their layout height when
        // the IME opens. Pass the actual keyboard inset to popup positioning.
        ViewCompat.setOnApplyWindowInsetsListener(bridge.getWebView(), (view, insets) -> {
            view.post(this::publishKeyboardInsets);
            publishEditorInsets();
            return insets;
        });
        bridge.getWebView().addOnLayoutChangeListener((v,l,t,r,b,oldL,oldT,oldR,oldB) -> publishEditorInsets());
        bridge.getWebView().getViewTreeObserver().addOnGlobalLayoutListener(this::publishKeyboardInsets);
        ViewCompat.requestApplyInsets(bridge.getWebView());

        // 判断设备类型
        if (isTablet()) {
            // 平板：允许自由旋转
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR);
        } else {
            // 手机：强制横屏（允许左右横屏旋转）
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
        }

        // 设置全屏模式，隐藏导航栏和状态栏
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
        );
    }

    // Some fullscreen keyboards obscure the WebView without resizing it or
    // reporting IME visibility. The visible display frame supplies that fallback.
    private void publishKeyboardInsets() {
        View view = bridge.getWebView();
        int viewportHeight = view.getHeight();
        if (viewportHeight <= 0) return;
        Rect frame = new Rect();
        view.getWindowVisibleDisplayFrame(frame);
        int[] position = new int[2];
        view.getLocationOnScreen(position);
        int visibleHeight = frame.bottom > 0
            ? Math.max(0, Math.min(viewportHeight, frame.bottom - position[1])) : viewportHeight;
        WindowInsetsCompat insets = ViewCompat.getRootWindowInsets(view);
        if (insets != null) {
            int ime = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom;
            if (ime > 0) {
                View root = view.getRootView();
                int[] rootPosition = new int[2];
                root.getLocationOnScreen(rootPosition);
                visibleHeight = Math.min(visibleHeight,
                    Math.max(0, rootPosition[1] + root.getHeight() - ime - position[1]));
            }
        }
        if (visibleHeight == lastVisibleHeight && viewportHeight == lastViewportHeight) return;
        lastVisibleHeight = visibleHeight;
        lastViewportHeight = viewportHeight;
        bridge.getWebView().evaluateJavascript("window.dispatchEvent(new CustomEvent('cocube-keyboard-insets', {detail:{height:"
            + (viewportHeight - visibleHeight) + "/(window.devicePixelRatio||1),viewportHeight:"
            + viewportHeight + "/(window.devicePixelRatio||1),visibleHeight:"
            + visibleHeight + "/(window.devicePixelRatio||1)}}));", null);
    }

    // Insets are relative to the WebView, not the whole display. Some Android
    // versions already resize the WebView around system bars or a cutout.
    JSObject editorInsets() {
        View view = bridge.getWebView();
        View root = view.getRootView();
        WindowInsetsCompat windowInsets = ViewCompat.getRootWindowInsets(view);
        JSObject result = new JSObject();
        if (windowInsets == null) return result;
        Insets cutout = windowInsets.getInsets(WindowInsetsCompat.Type.displayCutout());
        Insets bars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
        int[] viewLocation = new int[2], rootLocation = new int[2];
        view.getLocationOnScreen(viewLocation);
        root.getLocationOnScreen(rootLocation);
        int left = viewLocation[0] - rootLocation[0];
        int top = viewLocation[1] - rootLocation[1];
        int right = root.getWidth() - left - view.getWidth();
        int bottom = root.getHeight() - top - view.getHeight();
        float density = getResources().getDisplayMetrics().density;
        result.put("left", Math.max(0, Math.max(cutout.left, bars.left) - left) / density);
        result.put("top", Math.max(0, Math.max(cutout.top, bars.top) - top) / density);
        result.put("right", Math.max(0, Math.max(cutout.right, bars.right) - right) / density);
        result.put("bottom", Math.max(0, Math.max(cutout.bottom, bars.bottom) - bottom) / density);
        result.put("cutoutLeft", Math.max(0, cutout.left - left) / density);
        result.put("barLeft", Math.max(0, bars.left - left) / density);
        result.put("barRight", Math.max(0, bars.right - right) / density);
        return result;
    }

    private void publishEditorInsets() {
        bridge.getWebView().evaluateJavascript(
            "window.dispatchEvent(new CustomEvent('cocube-window-insets',{detail:"
                + editorInsets().toString() + "}));", null);
    }

    /**
     * 判断是否为平板设备
     * 方法1: 使用最小屏幕宽度判断（推荐）
     */
    private boolean isTablet() {
        // 平板通常最小宽度 >= 600dp
        return getResources().getConfiguration().smallestScreenWidthDp >= 600;
    }

    /**
     * 判断是否为平板设备
     * 方法2: 使用屏幕尺寸分类（备选）
     */
    private boolean isTabletAlternative() {
        int screenLayout = getResources().getConfiguration().screenLayout;
        screenLayout &= Configuration.SCREENLAYOUT_SIZE_MASK;
        
        return screenLayout == Configuration.SCREENLAYOUT_SIZE_LARGE ||
               screenLayout == Configuration.SCREENLAYOUT_SIZE_XLARGE;
    }
}
