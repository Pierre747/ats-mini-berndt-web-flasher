package io.github.pierre747.atsflasher;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.hardware.usb.UsbConstants;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbDeviceConnection;
import android.hardware.usb.UsbEndpoint;
import android.hardware.usb.UsbInterface;
import android.hardware.usb.UsbManager;
import android.os.Build;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;

/**
 * USB serial for the page (window.AtsUsb, see src/flasher/native-usb.ts): the radio's own USB port
 * (ESP32-S3 USB-Serial/JTAG, a standard CDC-ACM device) driven with Android's USB host API.
 * Same requests as the browser's WebUSB adapter (src/flasher/webusb-cdc.ts): bulk endpoints of the CDC data
 * interface for the bytes, SET_LINE_CODING and SET_CONTROL_LINE_STATE (DTR/RTS, the reset into download mode)
 * on the CDC communication interface. Events go back through window.__atsUsb(event).
 */
final class UsbBridge {
    private static final String ACTION_PERMISSION = "io.github.pierre747.atsflasher.USB_PERMISSION";
    private static final int ESPRESSIF_VID = 0x303a;
    private static final int CDC_COMM = 0x02;
    private static final int CDC_DATA = 0x0a;
    private static final int CLASS_OUT = 0x21; // host to device, class, interface
    private static final int SET_LINE_CODING = 0x20;
    private static final int SET_CONTROL_LINE_STATE = 0x22;
    private static final int TIMEOUT_MS = 2000;

    private final Activity activity;
    private final WebView web;
    private final UsbManager manager;
    private final Object lock = new Object();

    private UsbDevice device;
    private UsbDeviceConnection conn;
    private UsbInterface comm, data;
    private UsbEndpoint in, out;
    private Thread reader;
    private volatile boolean running;

    /** Bytes read but not yet handed to the page; one hand-over at a time keeps big reads (backups) fast. */
    private final ByteArrayOutputStream pending = new ByteArrayOutputStream();
    private boolean flushQueued;

    private final BroadcastReceiver receiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            String action = intent.getAction();
            UsbDevice d = intent.getParcelableExtra(UsbManager.EXTRA_DEVICE);
            if (ACTION_PERMISSION.equals(action)) {
                boolean ok = intent.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED, false);
                if (d != null) device = d;
                permission(ok && device != null && manager.hasPermission(device), ok ? null : "denied");
            } else if (UsbManager.ACTION_USB_DEVICE_DETACHED.equals(action)) {
                if (d != null && device != null && d.getDeviceName().equals(device.getDeviceName())) {
                    boolean wasOpen = conn != null;
                    close();
                    if (wasOpen) emit(event("detached"));
                }
            }
        }
    };

    UsbBridge(Activity activity, WebView web) {
        this.activity = activity;
        this.web = web;
        this.manager = (UsbManager) activity.getSystemService(Context.USB_SERVICE);
        IntentFilter filter = new IntentFilter();
        filter.addAction(ACTION_PERMISSION);
        filter.addAction(UsbManager.ACTION_USB_DEVICE_DETACHED);
        if (Build.VERSION.SDK_INT >= 33) activity.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED);
        else activity.registerReceiver(receiver, filter);
    }

    void dispose() {
        close();
        try {
            activity.unregisterReceiver(receiver);
        } catch (IllegalArgumentException e) {
            /* not registered */
        }
    }

    /** Finds the radio and asks Android for access (a system dialog the first time). Answers with a "permission" event. */
    @JavascriptInterface
    public void request() {
        activity.runOnUiThread(() -> {
            UsbDevice found = null;
            for (UsbDevice d : manager.getDeviceList().values()) {
                if (findLayout(d) == null) continue;
                if (found == null || d.getVendorId() == ESPRESSIF_VID) found = d;
            }
            if (found == null) {
                permission(false, "no_device");
                return;
            }
            device = found;
            if (manager.hasPermission(found)) {
                permission(true, null);
                return;
            }
            Intent intent = new Intent(ACTION_PERMISSION).setPackage(activity.getPackageName());
            int flags = Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0;
            manager.requestPermission(found, PendingIntent.getBroadcast(activity, 0, intent, flags));
        });
    }

    /** Opens the radio's serial interface. Returns "" or an error message. */
    @JavascriptInterface
    public String open(int baudRate) {
        synchronized (lock) {
            closeLocked();
            if (device == null || !manager.hasPermission(device)) return "Failed to open: no USB access to the radio";
            UsbInterface[] layout = findLayout(device);
            if (layout == null) return "Failed to open: no USB serial (CDC) interface on this device";
            UsbDeviceConnection c = manager.openDevice(device);
            if (c == null) return "Failed to open: the radio was unplugged or is in use";
            if (!c.claimInterface(layout[0], true) || !c.claimInterface(layout[1], true)) {
                c.close();
                return "Failed to open: the USB interface is in use by another app";
            }
            conn = c;
            comm = layout[0];
            data = layout[1];
            for (int i = 0; i < data.getEndpointCount(); i++) {
                UsbEndpoint e = data.getEndpoint(i);
                if (e.getType() != UsbConstants.USB_ENDPOINT_XFER_BULK) continue;
                if (e.getDirection() == UsbConstants.USB_DIR_IN) in = e;
                else out = e;
            }
            byte[] coding = {
                (byte) baudRate, (byte) (baudRate >> 8), (byte) (baudRate >> 16), (byte) (baudRate >> 24),
                0, 0, 8, // 1 stop bit, no parity, 8 data bits
            };
            if (conn.controlTransfer(CLASS_OUT, SET_LINE_CODING, 0, comm.getId(), coding, coding.length, TIMEOUT_MS) < 0) {
                closeLocked();
                return "Failed to open: SET_LINE_CODING refused";
            }
            running = true;
            final UsbDeviceConnection rc = conn;
            final UsbEndpoint re = in;
            reader = new Thread(() -> readLoop(rc, re), "ats-usb-read");
            reader.start();
            return "";
        }
    }

    /** DTR and RTS (esptool's reset into download mode). Returns "" or an error message. */
    @JavascriptInterface
    public String setSignals(boolean dtr, boolean rts) {
        synchronized (lock) {
            if (conn == null) return "The USB device is not open";
            int value = (dtr ? 1 : 0) | (rts ? 2 : 0);
            if (conn.controlTransfer(CLASS_OUT, SET_CONTROL_LINE_STATE, value, comm.getId(), null, 0, TIMEOUT_MS) < 0)
                return "USB control request 0x22 failed";
            return "";
        }
    }

    /** Sends bytes (base64). Returns "" or an error message. */
    @JavascriptInterface
    public String write(String b64) {
        byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
        UsbDeviceConnection c;
        UsbEndpoint e;
        synchronized (lock) {
            c = conn;
            e = out;
        }
        if (c == null || e == null) return "The USB device is not open";
        int done = 0;
        while (done < bytes.length) {
            int n = Math.min(16384, bytes.length - done);
            int sent = c.bulkTransfer(e, bytes, done, n, TIMEOUT_MS);
            if (sent < 0) return "USB write failed";
            done += sent;
        }
        return "";
    }

    @JavascriptInterface
    public void close() {
        synchronized (lock) {
            closeLocked();
        }
    }

    private void closeLocked() {
        running = false;
        Thread t = reader;
        reader = null;
        if (t != null && t != Thread.currentThread()) {
            try {
                t.join(500);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }
        if (conn != null) {
            if (data != null) conn.releaseInterface(data);
            if (comm != null) conn.releaseInterface(comm);
            conn.close();
        }
        conn = null;
        comm = data = null;
        in = out = null;
        synchronized (pending) {
            pending.reset();
        }
    }

    /**
     * One full-speed packet per read: a transfer always ends after it, so a read never waits for bytes that
     * were not sent (a bigger buffer could lose a whole packet on timeout).
     */
    private void readLoop(UsbDeviceConnection c, UsbEndpoint e) {
        byte[] buf = new byte[e.getMaxPacketSize()];
        while (running) {
            int n = c.bulkTransfer(e, buf, buf.length, 200);
            if (n <= 0 || !running) continue;
            synchronized (pending) {
                pending.write(buf, 0, n);
                if (flushQueued) continue;
                flushQueued = true;
            }
            web.post(this::flush);
        }
    }

    private void flush() {
        byte[] bytes;
        synchronized (pending) {
            bytes = pending.toByteArray();
            pending.reset();
            flushQueued = false;
        }
        if (bytes.length == 0) return;
        JSONObject ev = event("data");
        try {
            ev.put("b64", Base64.encodeToString(bytes, Base64.NO_WRAP));
        } catch (JSONException ignored) {
            /* cannot happen with a string */
        }
        emit(ev);
    }

    /** [communication interface, data interface with bulk IN and OUT], or null when the device is no CDC serial port. */
    private static UsbInterface[] findLayout(UsbDevice d) {
        UsbInterface c = null, dt = null;
        for (int i = 0; i < d.getInterfaceCount(); i++) {
            UsbInterface f = d.getInterface(i);
            if (f.getInterfaceClass() == CDC_COMM && c == null) c = f;
            if (f.getInterfaceClass() == CDC_DATA && dt == null) {
                boolean hasIn = false, hasOut = false;
                for (int j = 0; j < f.getEndpointCount(); j++) {
                    UsbEndpoint e = f.getEndpoint(j);
                    if (e.getType() != UsbConstants.USB_ENDPOINT_XFER_BULK) continue;
                    if (e.getDirection() == UsbConstants.USB_DIR_IN) hasIn = true;
                    else hasOut = true;
                }
                if (hasIn && hasOut) dt = f;
            }
        }
        return c != null && dt != null ? new UsbInterface[] {c, dt} : null;
    }

    private void permission(boolean ok, String error) {
        JSONObject ev = event("permission");
        try {
            ev.put("ok", ok);
            if (device != null) {
                ev.put("vid", device.getVendorId());
                ev.put("pid", device.getProductId());
            }
            if (error != null) ev.put("error", error);
        } catch (JSONException ignored) {
            /* cannot happen */
        }
        emit(ev);
    }

    private static JSONObject event(String type) {
        JSONObject ev = new JSONObject();
        try {
            ev.put("type", type);
        } catch (JSONException ignored) {
            /* cannot happen */
        }
        return ev;
    }

    private void emit(JSONObject ev) {
        final String js = "window.__atsUsb&&window.__atsUsb(" + ev + ")";
        web.post(() -> web.evaluateJavascript(js, null));
    }
}
