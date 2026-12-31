package com.oxusdeck.client;

import android.util.Base64;
import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.security.SecureRandom;

/**
 * OXUS DECK Native Java RFC-6455 WebSocket + UDP LAN Discovery + USB Forward TCP Bridge.
 * Zero external dependencies — compatible with Android 4.4 (API 19) through Android 15+.
 */
public class OxusConnection {

    public interface Listener {
        void onConnected();
        void onMessage(String jsonText);
        void onDisconnected(String reason);
        void onPcDiscovered(String ip, int port, String hostname);
    }

    private static final int MODE_NONE = 0;
    private static final int MODE_WS = 1;
    private static final int MODE_USB_TCP = 2;

    private final Listener listener;
    private volatile boolean running = false;
    private volatile boolean usbServerRunning = false;
    private volatile int activeMode = MODE_NONE;

    private Socket socket;
    private OutputStream out;
    private Thread readerThread;
    private Thread udpThread;

    private ServerSocket usbServerSocket;
    private Socket usbClientSocket;
    private OutputStream usbOut;
    private Thread usbServerThread;

    public OxusConnection(Listener listener) {
        this.listener = listener;
    }

    public boolean isUsbConnected() {
        return activeMode == MODE_USB_TCP && usbClientSocket != null && !usbClientSocket.isClosed();
    }

    /**
     * Listens locally on 127.0.0.1:usbPort for PC connections forwarded via `adb forward`.
     * Works on every Android version from Android 4.4 KitKat (API 19) through Android 15+.
     */
    public void startUsbServer(final int usbPort) {
        if (usbServerRunning) return;
        usbServerRunning = true;
        usbServerThread = new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    usbServerSocket = new ServerSocket();
                    usbServerSocket.setReuseAddress(true);
                    usbServerSocket.bind(new InetSocketAddress("127.0.0.1", usbPort));

                    while (usbServerRunning) {
                        final Socket client = usbServerSocket.accept();
                        new Thread(new Runnable() {
                            @Override
                            public void run() {
                                handleUsbClient(client);
                            }
                        }).start();
                    }
                } catch (Throwable ignored) {
                } finally {
                    usbServerRunning = false;
                    closeQuietly(usbServerSocket);
                    usbServerSocket = null;
                }
            }
        });
        usbServerThread.start();
    }

    private void handleUsbClient(final Socket client) {
        // Close previous WS or USB client cleanly
        disconnectWsInternal();
        closeUsbClientInternal();

        try {
            client.setTcpNoDelay(true);
            synchronized (this) {
                usbClientSocket = client;
                usbOut = new BufferedOutputStream(client.getOutputStream());
                activeMode = MODE_USB_TCP;
                running = true;
            }

            // Immediately send hello so the PC confirms the Android app is open and ready
            sendUsbLine("{\"type\":\"hello\",\"device\":\"OXUS Android\"}");
            listener.onConnected();

            BufferedReader reader = new BufferedReader(
                    new InputStreamReader(client.getInputStream(), "UTF-8")
            );
            String line;
            while (usbServerRunning && (line = reader.readLine()) != null) {
                String trimmed = line.trim();
                if (trimmed.length() > 0) {
                    listener.onMessage(trimmed);
                }
            }
        } catch (Throwable ignored) {
        } finally {
            boolean wasCurrent;
            synchronized (this) {
                wasCurrent = (usbClientSocket == client);
                if (wasCurrent) {
                    usbClientSocket = null;
                    usbOut = null;
                    if (activeMode == MODE_USB_TCP) {
                        activeMode = MODE_NONE;
                        running = false;
                    }
                }
            }
            closeQuietly(client);
            if (wasCurrent && usbServerRunning) {
                listener.onDisconnected("USB baglantisi koptu");
            }
        }
    }

    public void stopUsbServer() {
        usbServerRunning = false;
        closeUsbClientInternal();
        closeQuietly(usbServerSocket);
        usbServerSocket = null;
        if (usbServerThread != null) {
            usbServerThread.interrupt();
            usbServerThread = null;
        }
    }

    public void startUdpDiscovery(final int udpPort) {
        stopUdpDiscovery();
        udpThread = new Thread(new Runnable() {
            @Override
            public void run() {
                DatagramSocket ds = null;
                try {
                    ds = new DatagramSocket(null);
                    ds.setReuseAddress(true);
                    ds.bind(new InetSocketAddress(udpPort));
                    ds.setBroadcast(true);
                    byte[] buf = new byte[512];
                    while (!Thread.currentThread().isInterrupted()) {
                        DatagramPacket packet = new DatagramPacket(buf, buf.length);
                        ds.receive(packet);
                        String payload = new String(packet.getData(), 0, packet.getLength(), "UTF-8");
                        if (payload.startsWith("OXUS_PC|")) {
                            String[] parts = payload.split("\\|");
                            if (parts.length >= 3) {
                                String ip = packet.getAddress().getHostAddress();
                                int port = Integer.parseInt(parts[1]);
                                listener.onPcDiscovered(ip, port, parts[2]);
                            }
                        }
                    }
                } catch (Throwable ignored) {
                } finally {
                    if (ds != null) ds.close();
                }
            }
        });
        udpThread.start();
    }

    public void stopUdpDiscovery() {
        if (udpThread != null) {
            udpThread.interrupt();
            udpThread = null;
        }
    }

    public void connect(final String host, final int port, final String pin) {
        disconnectWsInternal();
        closeUsbClientInternal();
        running = true;
        activeMode = MODE_WS;

        readerThread = new Thread(new Runnable() {
            @Override
            public void run() {
                Socket localSocket = null;
                try {
                    localSocket = new Socket();
                    localSocket.setTcpNoDelay(true);
                    localSocket.connect(new InetSocketAddress(host, port), 4000);

                    InputStream in = new BufferedInputStream(localSocket.getInputStream());
                    OutputStream localOut = new BufferedOutputStream(localSocket.getOutputStream());

                    synchronized (OxusConnection.this) {
                        if (activeMode != MODE_WS) {
                            closeQuietly(localSocket);
                            return;
                        }
                        socket = localSocket;
                        out = localOut;
                    }

                    byte[] keyBytes = new byte[16];
                    new SecureRandom().nextBytes(keyBytes);
                    String wsKey = Base64.encodeToString(keyBytes, Base64.NO_WRAP);

                    String handshake =
                            "GET /?pin=" + pin + " HTTP/1.1\r\n" +
                            "Host: " + host + ":" + port + "\r\n" +
                            "Upgrade: websocket\r\n" +
                            "Connection: Upgrade\r\n" +
                            "Sec-WebSocket-Key: " + wsKey + "\r\n" +
                            "Sec-WebSocket-Version: 13\r\n\r\n";
                    localOut.write(handshake.getBytes("UTF-8"));
                    localOut.flush();

                    ByteArrayOutputStream headerBuf = new ByteArrayOutputStream();
                    int prev = 0, curr;
                    while ((curr = in.read()) != -1) {
                        headerBuf.write(curr);
                        if (prev == '\r' && curr == '\n' && headerBuf.toString("UTF-8").endsWith("\r\n\r\n")) {
                            break;
                        }
                        prev = curr;
                    }

                    if (!headerBuf.toString("UTF-8").contains("101")) {
                        throw new Exception("PIN hatali veya sunucu reddetti");
                    }

                    listener.onConnected();

                    while (running && activeMode == MODE_WS) {
                        int b1 = in.read();
                        if (b1 == -1) break;
                        int opcode = b1 & 0x0F;
                        int b2 = in.read();
                        if (b2 == -1) break;

                        long len = b2 & 0x7F;
                        if (len == 126) {
                            len = ((in.read() & 0xFF) << 8) | (in.read() & 0xFF);
                        } else if (len == 127) {
                            len = 0;
                            for (int i = 0; i < 8; i++) {
                                len = (len << 8) | (in.read() & 0xFF);
                            }
                        }

                        if (opcode == 8) break;

                        byte[] data = new byte[(int) len];
                        int offset = 0;
                        while (offset < len) {
                            int r = in.read(data, offset, (int) len - offset);
                            if (r == -1) break;
                            offset += r;
                        }
                        if (opcode == 1) {
                            listener.onMessage(new String(data, "UTF-8"));
                        }
                    }
                } catch (Exception ex) {
                    if (activeMode == MODE_WS) {
                        listener.onDisconnected(ex.getMessage() != null ? ex.getMessage() : "Baglanti koptu");
                    }
                } finally {
                    closeQuietly(localSocket);
                    synchronized (OxusConnection.this) {
                        if (socket == localSocket) {
                            socket = null;
                            out = null;
                            if (activeMode == MODE_WS) {
                                activeMode = MODE_NONE;
                                running = false;
                            }
                        }
                    }
                }
            }
        });
        readerThread.start();
    }

    private void sendUsbLine(final String text) {
        synchronized (this) {
            if (usbOut == null) return;
            try {
                String clean = text.replace("\r", "").replace("\n", "") + "\n";
                usbOut.write(clean.getBytes("UTF-8"));
                usbOut.flush();
            } catch (Exception ignored) {
            }
        }
    }

    public synchronized void sendText(final String text) {
        if (!running) return;
        final int mode = activeMode;
        new Thread(new Runnable() {
            @Override
            public void run() {
                if (mode == MODE_USB_TCP) {
                    sendUsbLine(text);
                    return;
                }
                if (mode != MODE_WS) return;
                try {
                    byte[] payload = text.getBytes("UTF-8");
                    byte[] mask = new byte[4];
                    new SecureRandom().nextBytes(mask);

                    ByteArrayOutputStream frame = new ByteArrayOutputStream();
                    frame.write(0x81);
                    if (payload.length <= 125) {
                        frame.write(0x80 | payload.length);
                    } else if (payload.length <= 65535) {
                        frame.write(0x80 | 126);
                        frame.write((payload.length >> 8) & 0xFF);
                        frame.write(payload.length & 0xFF);
                    } else {
                        frame.write(0x80 | 127);
                        for (int i = 7; i >= 0; i--) {
                            frame.write((int) ((payload.length >> (8 * i)) & 0xFF));
                        }
                    }
                    frame.write(mask);
                    for (int i = 0; i < payload.length; i++) {
                        frame.write(payload[i] ^ mask[i % 4]);
                    }
                    synchronized (OxusConnection.this) {
                        if (out != null && activeMode == MODE_WS) {
                            out.write(frame.toByteArray());
                            out.flush();
                        }
                    }
                } catch (Exception ignored) {
                }
            }
        }).start();
    }

    public void disconnect() {
        running = false;
        activeMode = MODE_NONE;
        disconnectWsInternal();
        closeUsbClientInternal();
    }

    private synchronized void disconnectWsInternal() {
        closeQuietly(socket);
        socket = null;
        out = null;
    }

    private synchronized void closeUsbClientInternal() {
        closeQuietly(usbClientSocket);
        usbClientSocket = null;
        usbOut = null;
    }

    private void closeQuietly(Socket s) {
        try {
            if (s != null) s.close();
        } catch (Throwable ignored) {
        }
    }

    private void closeQuietly(ServerSocket ss) {
        try {
            if (ss != null) ss.close();
        } catch (Throwable ignored) {
        }
    }
}
