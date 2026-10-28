package com.cocuberobot.mb;

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import android.util.Base64;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "CoCubeFilePicker")
public class CoCubeFilePickerPlugin extends Plugin {
    private static final String EXTERNAL_STORAGE_AUTHORITY = "com.android.externalstorage.documents";
    private static final String COCUBE_DOCUMENT_ID = "primary:Documents/CoCube";

    @PluginMethod
    public void openFile(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Uri initialUri = DocumentsContract.buildDocumentUri(EXTERNAL_STORAGE_AUTHORITY, COCUBE_DOCUMENT_ID);
            intent.putExtra(DocumentsContract.EXTRA_INITIAL_URI, initialUri);
        }

        startActivityForResult(call, intent, "handleOpenFile");
    }

    @ActivityCallback
    public void handleOpenFile(PluginCall call, ActivityResult activityResult) {
        if (call == null) return;
        Intent resultData = activityResult.getData();
        if (activityResult.getResultCode() != Activity.RESULT_OK || resultData == null || resultData.getData() == null) {
            JSObject result = new JSObject();
            result.put("cancelled", true);
            call.resolve(result);
            return;
        }

        Uri uri = resultData.getData();
        try {
            JSObject result = new JSObject();
            result.put("cancelled", false);
            result.put("name", displayName(uri));
            result.put("data", Base64.encodeToString(readBytes(uri), Base64.NO_WRAP));
            call.resolve(result);
        } catch (IOException error) {
            call.reject("Unable to read selected file", error);
        }
    }

    @PluginMethod
    public void saveFile(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        // MicroBlocks uses .ubp/.ubl; text/plain makes DocumentsUI append .txt.
        intent.setType("application/octet-stream");
        intent.putExtra(Intent.EXTRA_TITLE, call.getString("name", "untitled.ubp"));
        startActivityForResult(call, intent, "handleSaveFile");
    }

    @ActivityCallback
    public void handleSaveFile(PluginCall call, ActivityResult activityResult) {
        if (call == null) return;
        Intent resultData = activityResult.getData();
        JSObject result = new JSObject();
        if (activityResult.getResultCode() != Activity.RESULT_OK || resultData == null || resultData.getData() == null) {
            result.put("cancelled", true);
            call.resolve(result);
            return;
        }
        try (OutputStream output = getContext().getContentResolver().openOutputStream(resultData.getData(), "wt")) {
            if (output == null) throw new IOException("Selected document cannot be opened");
            output.write(call.getString("text", "").getBytes(StandardCharsets.UTF_8));
            result.put("cancelled", false);
            call.resolve(result);
        } catch (IOException error) {
            call.reject("Unable to save selected file", error);
        }
    }

    private byte[] readBytes(Uri uri) throws IOException {
        try (InputStream input = getContext().getContentResolver().openInputStream(uri);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            if (input == null) throw new IOException("Selected document cannot be opened");

            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) {
                output.write(buffer, 0, count);
            }
            return output.toByteArray();
        }
    }

    private String displayName(Uri uri) {
        try (Cursor cursor = getContext().getContentResolver().query(
            uri,
            new String[] { OpenableColumns.DISPLAY_NAME },
            null,
            null,
            null
        )) {
            if (cursor != null && cursor.moveToFirst()) {
                int nameColumn = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (nameColumn >= 0) return cursor.getString(nameColumn);
            }
        }
        return "Untitled";
    }
}
