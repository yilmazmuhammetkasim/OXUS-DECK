package com.oxusdeck.client;

import android.util.Base64;
import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.security.SecureRandom;

/**
 * OXUS DECK Native Java RFC-6455 WebSocket + UDP LAN Discovery Client.
 * Zero external dependencies — compatible with Android 4.4 (API 19) through Android 15+.
 */
public class OxusConnection {

    public interface Listener {
        void onConnected();
        void onMessage(String jsonText);
        void onDisconnected(String reason);
        void onPcDiscovered(String ip, int port, String hostname);
    }

    private final Listener listener;
    private volatile boolean running = false;
    private Socket socket;
    private OutputStream out;
    private Thread readerThread;
    private Thread udpThread;

    public OxusConnection(Listener listener) {
        this.listener = listener;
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
        disconnect();
        running = true;
        readerThread = new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    socket = new Socket();
                    socket.setTcpNoDelay(true);
                    socket.connect(new InetSocketAddress(host, port), 4000);

                    InputStream in = new BufferedInputStream(socket.getInputStream());
                    out = new BufferedOutputStream(socket.getOutputStream());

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
                    out.write(handshake.getBytes("UTF-8"));
                    out.flush();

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

                    while (running) {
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
                    listener.onDisconnected(ex.getMessage() != null ? ex.getMessage() : "Baglanti koptu");
                } finally {
                    disconnectInternal();
                }
            }
        });
        readerThread.start();
    }

    public synchronized void sendText(final String text) {
        if (!running || out == null) return;
        new Thread(new Runnable() {
            @Override
            public void run() {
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
                        if (out != null) {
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
        disconnectInternal();
    }

    private void disconnectInternal() {
        try {
            if (socket != null) socket.close();
        } catch (Exception ignored) {
        }
        socket = null;
        out = null;
    }
}
