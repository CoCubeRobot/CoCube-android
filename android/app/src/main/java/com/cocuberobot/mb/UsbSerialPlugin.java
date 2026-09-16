package com.cocuberobot.mb;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbDeviceConnection;
import android.hardware.usb.UsbManager;
import android.os.Build;
import android.util.Log;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.hoho.android.usbserial.driver.CdcAcmSerialDriver;
import com.hoho.android.usbserial.driver.Ch34xSerialDriver;
import com.hoho.android.usbserial.driver.ProbeTable;
import com.hoho.android.usbserial.driver.UsbSerialDriver;
import com.hoho.android.usbserial.driver.UsbSerialPort;
import com.hoho.android.usbserial.driver.UsbSerialProber;
import com.hoho.android.usbserial.util.SerialInputOutputManager;

import org.json.JSONArray;
import org.json.JSONException;

import java.io.IOException;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@CapacitorPlugin(name = "UsbSerial")
public class UsbSerialPlugin extends Plugin {
    private static final String TAG = "CoCubeUsbSerial";
    private static final String ACTION_USB_PERMISSION = "com.cocuberobot.mb.USB_PERMISSION";
    private static final int READ_WAIT_MILLIS = 0;
    private static final int WRITE_WAIT_MILLIS = 2000;
    private static final boolean DEBUG_IO = false;

    private UsbManager usbManager;
    private UsbSerialProber usbSerialProber;
    private UsbSerialPort serialPort;
    private UsbDeviceConnection connection;
    private UsbDevice currentDevice;
    private SerialInputOutputManager ioManager;
    private PluginCall permissionCall;
    private UsbDevice permissionDevice;
    private int writeCount;
    private int readCount;
    private boolean closing;

    private final BroadcastReceiver usbReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            String action = intent.getAction();
            if (ACTION_USB_PERMISSION.equals(action)) {
                handlePermissionResult(intent);
            } else if (UsbManager.ACTION_USB_DEVICE_DETACHED.equals(action)) {
                UsbDevice detachedDevice = intent.getParcelableExtra(UsbManager.EXTRA_DEVICE);
                if (currentDevice != null && sameDevice(currentDevice, detachedDevice)) {
                    closeInternal();
                    notifyListeners("usbSerialDisconnected", new JSObject());
                }
            }
        }
    };

    @Override
    public void load() {
        usbManager = (UsbManager) getContext().getSystemService(Context.USB_SERVICE);
        ProbeTable probeTable = UsbSerialProber.getDefaultProbeTable();
        probeTable.addProduct(0x1A86, 0x7522, Ch34xSerialDriver.class);
        probeTable.addProduct(0x303A, 0x1001, CdcAcmSerialDriver.class);
        usbSerialProber = new UsbSerialProber(probeTable);

        IntentFilter filter = new IntentFilter();
        filter.addAction(ACTION_USB_PERMISSION);
        filter.addAction(UsbManager.ACTION_USB_DEVICE_DETACHED);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getContext().registerReceiver(usbReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            getContext().registerReceiver(usbReceiver, filter);
        }
    }

    @PluginMethod
    public void listDevices(PluginCall call) {
        JSArray devices = new JSArray();
        JSArray unsupportedDevices = new JSArray();
        List<UsbSerialDriver> drivers = findDrivers();
        int rawDeviceCount = usbManager.getDeviceList().size();

        Set<String> serialDeviceNames = new HashSet<>();
        for (UsbSerialDriver driver : drivers) {
            UsbDevice device = driver.getDevice();
            serialDeviceNames.add(device.getDeviceName());
            JSObject item = new JSObject();
            item.put("deviceId", String.valueOf(device.getDeviceId()));
            item.put("deviceName", device.getDeviceName());
            item.put("vendorId", device.getVendorId());
            item.put("productId", device.getProductId());
            item.put("portCount", driver.getPorts().size());
            item.put("hasPermission", usbManager.hasPermission(device));
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                item.put("manufacturerName", device.getManufacturerName());
                item.put("productName", device.getProductName());
            }
            devices.put(item);
        }

        for (UsbDevice device : usbManager.getDeviceList().values()) {
            if (serialDeviceNames.contains(device.getDeviceName())) {
                continue;
            }

            JSObject item = new JSObject();
            item.put("deviceId", String.valueOf(device.getDeviceId()));
            item.put("deviceName", device.getDeviceName());
            item.put("vendorId", device.getVendorId());
            item.put("productId", device.getProductId());
            item.put("hasPermission", usbManager.hasPermission(device));
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                item.put("manufacturerName", device.getManufacturerName());
                item.put("productName", device.getProductName());
            }
            unsupportedDevices.put(item);
        }

        JSObject result = new JSObject();
        result.put("rawDeviceCount", rawDeviceCount);
        result.put("devices", devices);
        result.put("unsupportedDevices", unsupportedDevices);
        if (DEBUG_IO) {
            Log.i(TAG, "listDevices serial=" + devices.length()
                + " unsupported=" + unsupportedDevices.length()
                + " raw=" + rawDeviceCount);
        }
        call.resolve(result);
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        UsbSerialDriver driver = findDriver(call);
        if (driver == null) {
            call.reject("No USB serial device found");
            return;
        }

        UsbDevice device = driver.getDevice();
        if (usbManager.hasPermission(device)) {
            JSObject result = new JSObject();
            result.put("granted", true);
            call.resolve(result);
            return;
        }

        if (permissionCall != null) {
            call.reject("Another USB permission request is already in progress");
            return;
        }

        permissionCall = call;
        permissionDevice = device;

        Intent intent = new Intent(ACTION_USB_PERMISSION);
        intent.setPackage(getContext().getPackageName());
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            flags |= PendingIntent.FLAG_MUTABLE;
        }

        PendingIntent permissionIntent = PendingIntent.getBroadcast(getContext(), 0, intent, flags);
        usbManager.requestPermission(device, permissionIntent);
    }

    @PluginMethod
    public void open(PluginCall call) {
        UsbSerialDriver driver = findDriver(call);
        if (driver == null) {
            call.reject("No USB serial device found");
            return;
        }

        UsbDevice device = driver.getDevice();
        if (!usbManager.hasPermission(device)) {
            call.reject("USB permission not granted");
            return;
        }

        if (driver.getPorts().isEmpty()) {
            call.reject("USB serial device has no ports");
            return;
        }

        int portIndex = call.getInt("portIndex", 0);
        if (portIndex < 0 || portIndex >= driver.getPorts().size()) {
            call.reject("Invalid USB serial port index");
            return;
        }

        int baudRate = call.getInt("baudRate", 115200);
        int dataBits = call.getInt("dataBits", 8);
        int stopBits = call.getInt("stopBits", UsbSerialPort.STOPBITS_1);
        int parity = call.getInt("parity", UsbSerialPort.PARITY_NONE);

        closeInternal();
        if (DEBUG_IO) {
            Log.i(TAG, "open device=" + device.getDeviceName()
                + " vid=0x" + Integer.toHexString(device.getVendorId())
                + " pid=0x" + Integer.toHexString(device.getProductId())
                + " port=" + portIndex
                + " baud=" + baudRate
                + " driver=" + driver.getClass().getSimpleName());
        }

        connection = usbManager.openDevice(device);
        if (connection == null) {
            call.reject("Unable to open USB device");
            return;
        }

        serialPort = driver.getPorts().get(portIndex);
        try {
            serialPort.open(connection);
            serialPort.setParameters(baudRate, dataBits, stopBits, parity);
            serialPort.setDTR(false);
            serialPort.setRTS(false);
            currentDevice = device;
            writeCount = 0;
            readCount = 0;
            closing = false;
            startIoManager();

            JSObject result = new JSObject();
            result.put("opened", true);
            result.put("deviceId", String.valueOf(device.getDeviceId()));
            result.put("deviceName", device.getDeviceName());
            if (DEBUG_IO) {
                Log.i(TAG, "open ok deviceId=" + device.getDeviceId());
            }
            call.resolve(result);
        } catch (Exception e) {
            closeInternal();
            Log.e(TAG, "Unable to open USB serial port", e);
            call.reject("Unable to open USB serial port: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void write(PluginCall call) {
        if (serialPort == null) {
            call.reject("USB serial port is not open");
            return;
        }

        JSONArray data = call.getArray("data");
        if (data == null) {
            call.reject("Missing data");
            return;
        }

        try {
            byte[] bytes = jsonArrayToBytes(data);
            serialPort.write(bytes, WRITE_WAIT_MILLIS);
            writeCount++;
            if (shouldLogPacket(writeCount)) {
                Log.i(TAG, "write #" + writeCount + " len=" + bytes.length + " data=" + previewBytes(bytes));
            }
            JSObject result = new JSObject();
            result.put("bytesWritten", bytes.length);
            call.resolve(result);
        } catch (Exception e) {
            call.reject("USB serial write failed: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void close(PluginCall call) {
        closeInternal();
        call.resolve();
    }

    @PluginMethod
    public void isOpen(PluginCall call) {
        JSObject result = new JSObject();
        result.put("open", serialPort != null);
        call.resolve(result);
    }

    @PluginMethod
    public void setDTR(PluginCall call) {
        setControlSignal(call, true);
    }

    @PluginMethod
    public void setRTS(PluginCall call) {
        setControlSignal(call, false);
    }

    @Override
    protected void handleOnDestroy() {
        closeInternal();
        try {
            getContext().unregisterReceiver(usbReceiver);
        } catch (Exception ignored) {
        }
        super.handleOnDestroy();
    }

    private void setControlSignal(PluginCall call, boolean dtr) {
        if (serialPort == null) {
            call.reject("USB serial port is not open");
            return;
        }

        boolean value = call.getBoolean("value", false);
        try {
            if (dtr) {
                serialPort.setDTR(value);
            } else {
                serialPort.setRTS(value);
            }
            if (DEBUG_IO) {
                Log.i(TAG, (dtr ? "setDTR " : "setRTS ") + value);
            }
            call.resolve();
        } catch (IOException e) {
            call.reject("Unable to set USB serial control signal: " + e.getMessage(), e);
        }
    }

    private void startIoManager() {
        if (serialPort == null) {
            return;
        }

        ioManager = new SerialInputOutputManager(serialPort, new SerialInputOutputManager.Listener() {
            @Override
            public void onNewData(byte[] data) {
                readCount++;
                if (shouldLogPacket(readCount)) {
                    Log.i(TAG, "read #" + readCount + " len=" + data.length + " data=" + previewBytes(data));
                }
                JSObject event = new JSObject();
                event.put("data", bytesToJSArray(data));
                notifyListeners("usbSerialData", event);
            }

            @Override
            public void onRunError(Exception e) {
                if (closing) {
                    return;
                }
                Log.e(TAG, "USB serial IO error", e);
                closeInternal();
                JSObject event = new JSObject();
                event.put("message", e.getMessage());
                notifyListeners("usbSerialError", event);
                notifyListeners("usbSerialDisconnected", new JSObject());
            }
        });
        ioManager.setReadTimeout(READ_WAIT_MILLIS);
        ioManager.start();
    }

    private void closeInternal() {
        closing = true;
        if (DEBUG_IO && (serialPort != null || connection != null)) {
            Log.i(TAG, "close");
        }

        if (ioManager != null) {
            ioManager.stop();
            ioManager = null;
        }

        if (serialPort != null) {
            try {
                serialPort.close();
            } catch (IOException ignored) {
            }
            serialPort = null;
        }

        if (connection != null) {
            connection.close();
            connection = null;
        }

        currentDevice = null;
    }

    private List<UsbSerialDriver> findDrivers() {
        return usbSerialProber.findAllDrivers(usbManager);
    }

    private UsbSerialDriver findDriver(PluginCall call) {
        String deviceId = call.getString("deviceId");
        List<UsbSerialDriver> drivers = findDrivers();
        if ((deviceId == null || deviceId.length() == 0) && drivers.size() == 1) {
            return drivers.get(0);
        }

        for (UsbSerialDriver driver : drivers) {
            UsbDevice device = driver.getDevice();
            if (String.valueOf(device.getDeviceId()).equals(deviceId) || device.getDeviceName().equals(deviceId)) {
                return driver;
            }
        }
        return null;
    }

    private void handlePermissionResult(Intent intent) {
        UsbDevice device = intent.getParcelableExtra(UsbManager.EXTRA_DEVICE);
        boolean granted = intent.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED, false);
        PluginCall call = permissionCall;
        UsbDevice expectedDevice = permissionDevice;

        permissionCall = null;
        permissionDevice = null;

        if (call == null) {
            return;
        }

        if (!granted || device == null || !sameDevice(device, expectedDevice)) {
            call.reject("USB permission denied");
            return;
        }

        JSObject result = new JSObject();
        result.put("granted", true);
        call.resolve(result);
    }

    private boolean sameDevice(UsbDevice first, UsbDevice second) {
        if (first == null || second == null) {
            return false;
        }
        return first.getDeviceId() == second.getDeviceId()
            || first.getDeviceName().equals(second.getDeviceName());
    }

    private byte[] jsonArrayToBytes(JSONArray data) throws JSONException {
        byte[] bytes = new byte[data.length()];
        for (int i = 0; i < data.length(); i++) {
            bytes[i] = (byte) (data.getInt(i) & 0xFF);
        }
        return bytes;
    }

    private JSArray bytesToJSArray(byte[] data) {
        JSArray result = new JSArray();
        for (byte datum : data) {
            result.put(datum & 0xFF);
        }
        return result;
    }

    private boolean shouldLogPacket(int count) {
        return DEBUG_IO && (count <= 30 || count % 200 == 0);
    }

    private String previewBytes(byte[] data) {
        int count = Math.min(data.length, 16);
        StringBuilder builder = new StringBuilder();
        for (int i = 0; i < count; i++) {
            if (i > 0) {
                builder.append(' ');
            }
            int value = data[i] & 0xFF;
            if (value < 0x10) {
                builder.append('0');
            }
            builder.append(Integer.toHexString(value));
        }
        if (data.length > count) {
            builder.append(" ...");
        }
        return builder.toString();
    }
}
