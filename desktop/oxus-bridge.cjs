const fs = require('fs');
const path = require('path');
const http = require('http');
const net = require('net');
const os = require('os');
const dgram = require('dgram');
const crypto = require('crypto');
const { exec, execFile, spawn } = require('child_process');
const WebSocket = require('ws');

const USB_FORWARD_PORT = 9847;

class OxusDesktopBridge {
  constructor(userDataDir) {
    this.userDataDir = userDataDir;
    this.profileFile = path.join(userDataDir, 'oxus-workspace.json');
    this.workspace = this.loadSavedWorkspace();
    this.server = null;
    this.wss = null;
    this.udp = null;
    this.udpInterval = null;
    this.tablets = new Set();
    this.usbForwardClient = null;
    this.usbReconnectTimer = null;
    this.usbKeepaliveTimer = null;
    this.psWorker = null;
    this.obsWs = null;
    this.obsReqId = 1;
    this.obsState = {
      currentScene: 'Oyun',
      mutedInputs: {},
      streaming: false,
      recording: false,
    };
  }

  loadSavedWorkspace() {
    try {
      if (fs.existsSync(this.profileFile)) {
        return JSON.parse(fs.readFileSync(this.profileFile, 'utf8'));
      }
    } catch {
      // ignore corrupted file
    }
    return null;
  }

  getLocalIp() {
    const nets = os.networkInterfaces();
    for (const name of Object.keys(nets)) {
      for (const netInfo of nets[name] || []) {
        if (netInfo.family === 'IPv4' && !netInfo.internal) {
          return netInfo.address;
        }
      }
    }
    return '127.0.0.1';
  }

  getPort() {
    return (this.workspace && this.workspace.device && this.workspace.device.serverPort) || 9845;
  }

  getUdpPort() {
    return (this.workspace && this.workspace.device && this.workspace.device.udpDiscoveryPort) || 9846;
  }

  getPin() {
    return String(
      (this.workspace && this.workspace.device && this.workspace.device.pairingPin) || '482916'
    );
  }

  start() {
    const port = this.getPort();
    this.server = http.createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          app: 'OXUS DECK',
          port,
          devices: this.tablets.size,
        })
      );
    });

    this.wss = new WebSocket.Server({ server: this.server });
    this.wss.on('connection', (ws, req) => {
      let isLocalUsb = false;
      try {
        const remoteIp = (req.socket && req.socket.remoteAddress) || '';
        isLocalUsb =
          remoteIp === '127.0.0.1' ||
          remoteIp === '::1' ||
          remoteIp === '::ffff:127.0.0.1';
        const urlObj = new URL(req.url, `http://localhost:${port}`);
        if (!isLocalUsb && urlObj.searchParams.get('pin') !== this.getPin()) {
          ws.close(4001, 'PIN hatali');
          return;
        }
      } catch {
        // allow local connect
      }

      const client = {
        transport: isLocalUsb ? 'usb-reverse' : 'wifi',
        isOpen: () => ws.readyState === WebSocket.OPEN,
        send: (str) => {
          if (ws.readyState === WebSocket.OPEN) ws.send(str);
        },
        close: () => {
          try {
            ws.close();
          } catch {
            // ignore
          }
        },
      };

      this.tablets.add(client);
      this.sendActiveProfile(client);
      client.send(JSON.stringify({ type: 'obs_state', ...this.obsState }));

      ws.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString());
          if (msg.type === 'trigger' && msg.button) {
            this.executeAction(msg.button);
          }
        } catch {
          // ignore invalid frames
        }
      });

      ws.on('close', () => this.tablets.delete(client));
    });

    this.server.listen(port, '0.0.0.0');

    // UDP Broadcast discovery so Android app automatically detects this PC
    this.udp = dgram.createSocket('udp4');
    this.udp.bind(() => {
      try {
        this.udp.setBroadcast(true);
      } catch {
        // ignore
      }
      this.udpInterval = setInterval(() => {
        const beacon = Buffer.from(`OXUS_PC|${this.getPort()}|${os.hostname()}`);
        this.udp.send(beacon, 0, beacon.length, this.getUdpPort(), '255.255.255.255');
      }, 2500);
    });

    this.initWindowsInputWorker();
    this.connectObs();
  }

  stop() {
    if (this.udpInterval) clearInterval(this.udpInterval);
    this.clearUsbTimers();
    this.closeUsbForwardClient();
    if (this.psWorker) {
      try {
        this.psWorker.stdin.end();
        this.psWorker.kill();
      } catch {
        // ignore
      }
      this.psWorker = null;
    }
    try {
      if (this.udp) this.udp.close();
      if (this.obsWs) this.obsWs.close();
      if (this.wss) this.wss.close();
      if (this.server) this.server.close();
    } catch {
      // ignore
    }
  }

  clearUsbTimers() {
    if (this.usbReconnectTimer) {
      clearInterval(this.usbReconnectTimer);
      this.usbReconnectTimer = null;
    }
    if (this.usbKeepaliveTimer) {
      clearInterval(this.usbKeepaliveTimer);
      this.usbKeepaliveTimer = null;
    }
  }

  closeUsbForwardClient() {
    if (this.usbForwardClient) {
      this.tablets.delete(this.usbForwardClient);
      this.usbForwardClient.close();
      this.usbForwardClient = null;
    }
  }

  syncWorkspace(workspace) {
    this.workspace = workspace;
    try {
      fs.writeFileSync(this.profileFile, JSON.stringify(workspace, null, 2), 'utf8');
    } catch {
      // ignore write failures
    }
    this.tablets.forEach((client) => this.sendActiveProfile(client));
    return { ok: true, connectedDevices: this.tablets.size };
  }

  sendActiveProfile(client) {
    if (!this.workspace || !this.workspace.profiles || !client || !client.isOpen()) return;
    const active =
      this.workspace.profiles.find((p) => p.id === this.workspace.activeProfileId) ||
      this.workspace.profiles[0];
    if (active) {
      client.send(JSON.stringify({ type: 'sync_profile', profile: active }));
    }
  }

  broadcastObsState() {
    const str = JSON.stringify({ type: 'obs_state', ...this.obsState });
    this.tablets.forEach((client) => {
      if (client.isOpen()) client.send(str);
    });
  }

  connectObs() {
    const obsCfg = (this.workspace && this.workspace.obs) || {
      host: '127.0.0.1',
      port: 4455,
      password: '',
    };
    const url = `ws://${obsCfg.host}:${obsCfg.port}`;
    try {
      this.obsWs = new WebSocket(url);
      this.obsWs.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString());
          if (msg.op === 0) {
            const identify = { rpcVersion: 1 };
            if (msg.d && msg.d.authentication && obsCfg.password) {
              const s1 = crypto
                .createHash('sha256')
                .update(obsCfg.password + msg.d.authentication.salt)
                .digest('base64');
              identify.authentication = crypto
                .createHash('sha256')
                .update(s1 + msg.d.authentication.challenge)
                .digest('base64');
            }
            this.obsWs.send(JSON.stringify({ op: 1, d: identify }));
          } else if (msg.op === 2) {
            this.sendObs('GetSceneList', {});
          } else if (msg.op === 5 && msg.d && msg.d.eventType === 'CurrentProgramSceneChanged') {
            this.obsState.currentScene = msg.d.eventData.sceneName;
            this.broadcastObsState();
          }
        } catch {
          // ignore
        }
      });
      this.obsWs.on('close', () => {
        setTimeout(() => this.connectObs(), 5000);
      });
      this.obsWs.on('error', () => {});
    } catch {
      // ignore
    }
  }

  sendObs(requestType, requestData = {}) {
    if (!this.obsWs || this.obsWs.readyState !== WebSocket.OPEN) return;
    this.obsWs.send(
      JSON.stringify({
        op: 6,
        d: { requestType, requestId: 'oxus-' + this.obsReqId++, requestData },
      })
    );
  }

  initWindowsInputWorker() {
    if (process.platform !== 'win32') return;
    if (this.psWorker && !this.psWorker.killed && this.psWorker.stdin && !this.psWorker.stdin.destroyed) {
      return;
    }
    try {
      const worker = spawn(
        'powershell.exe',
        ['-NoProfile', '-NoLogo', '-NonInteractive', '-Command', '-'],
        {
          windowsHide: true,
          stdio: ['pipe', 'ignore', 'ignore'],
        }
      );

      worker.on('error', () => {
        if (this.psWorker === worker) this.psWorker = null;
      });
      worker.on('exit', () => {
        if (this.psWorker === worker) this.psWorker = null;
      });

      // Compile user32.dll keybd_event and cache COM helpers ONCE at startup (~0ms per tap afterward)
      const bootstrap = [
        "Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class OxusKey { [DllImport(\"user32.dll\")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo); public static void Tap(byte vk) { keybd_event(vk, 0, 0, UIntPtr.Zero); keybd_event(vk, 0, 2, UIntPtr.Zero); } }'",
        '$global:oxusWsh = New-Object -ComObject WScript.Shell',
        '$global:oxusShell = New-Object -ComObject Shell.Application',
      ].join('\r\n');

      worker.stdin.write(bootstrap + '\r\n');
      this.psWorker = worker;
    } catch {
      this.psWorker = null;
    }
  }

  sendToPowerShellWorker(commandLine) {
    if (process.platform !== 'win32') return;
    this.initWindowsInputWorker();
    if (this.psWorker && this.psWorker.stdin && !this.psWorker.stdin.destroyed) {
      try {
        this.psWorker.stdin.write(commandLine + '\r\n');
        return;
      } catch {
        this.psWorker = null;
      }
    }
    // Fallback if persistent worker failed
    const encoded = Buffer.from(commandLine, 'utf16le').toString('base64');
    exec(`powershell -NoProfile -NonInteractive -EncodedCommand ${encoded}`);
  }

  sendVirtualKey(vkCode) {
    this.sendToPowerShellWorker(`[OxusKey]::Tap(${Number(vkCode)})`);
  }

  executeAction(btn) {
    if (!btn || !btn.actionType) return;
    switch (btn.actionType) {
      case 'obs_scene':
        this.obsState.currentScene = btn.obsSceneName;
        this.sendObs('SetCurrentProgramScene', { sceneName: btn.obsSceneName });
        this.broadcastObsState();
        break;
      case 'obs_audio_mute': {
        const inp = btn.obsAudioInput || 'Mikrofon';
        this.obsState.mutedInputs[inp] = !this.obsState.mutedInputs[inp];
        this.sendObs('ToggleInputMute', { inputName: inp });
        this.broadcastObsState();
        break;
      }
      case 'obs_stream_toggle':
        this.sendObs('ToggleStream', {});
        break;
      case 'obs_record_toggle':
        this.sendObs('ToggleRecord', {});
        break;
      case 'obs_replay_save':
        this.sendObs('SaveReplayBuffer', {});
        break;
      case 'media_control': {
        const vkMap = {
          play_pause: 0xb3,
          next: 0xb0,
          prev: 0xb1,
          vol_up: 0xaf,
          vol_down: 0xae,
          vol_mute: 0xad,
        };
        if (vkMap[btn.mediaCommand]) this.sendVirtualKey(vkMap[btn.mediaCommand]);
        break;
      }
      case 'pc_launch':
        if (btn.launchTarget && process.platform === 'win32') {
          exec(`start "" "${btn.launchTarget.replace(/"/g, '')}"`);
        }
        break;
      case 'pc_hotkey':
        if (btn.hotkey) {
          const keys = btn.hotkey
            .replace(/Ctrl\+/gi, '^')
            .replace(/Shift\+/gi, '+')
            .replace(/Alt\+/gi, '%')
            .toLowerCase();
          this.sendToPowerShellWorker(
            `$global:oxusWsh.SendKeys('${keys.replace(/'/g, "''")}')`
          );
        }
        break;
      case 'pc_system':
        if (btn.systemCommand === 'lock_pc' && process.platform === 'win32') {
          exec('rundll32.exe user32.dll,LockWorkStation');
        } else if (btn.systemCommand === 'screenshot') {
          this.sendVirtualKey(0x2c); // VK_SNAPSHOT (PrintScreen) — instant
        } else if (btn.systemCommand === 'show_desktop') {
          this.sendToPowerShellWorker('$global:oxusShell.MinimizeAll()');
        }
        break;
      case 'macro':
        if (Array.isArray(btn.macroSteps)) {
          let elapsed = 0;
          btn.macroSteps.forEach((step) => {
            elapsed += Number(step.delayMs || 0);
            setTimeout(() => {
              this.executeAction({
                actionType: step.actionType,
                ...step.payload,
                label: step.label,
              });
            }, elapsed);
          });
        }
        break;
    }
  }

  getAdbCandidates() {
    const candidates = [];
    const seen = new Set();
    const add = (p, requireExists) => {
      if (!p || seen.has(p)) return;
      if (requireExists && !fs.existsSync(p)) return;
      seen.add(p);
      candidates.push(p);
    };

    // 1. System PATH adb first if user already has working ADB daemon running
    add('adb', false);

    // 2. Bundled adb.exe unpacked from Electron app
    add(path.join(__dirname.replace('app.asar', 'app.asar.unpacked'), 'bin', 'adb', 'adb.exe'), true);
    add(path.join(__dirname, 'bin', 'adb', 'adb.exe'), true);

    // 3. Common Windows ADB / Android SDK locations
    const localAppData = process.env.LOCALAPPDATA || '';
    const userProfile = process.env.USERPROFILE || '';
    const progFiles86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
    if (localAppData) {
      add(path.join(localAppData, 'Android', 'Sdk', 'platform-tools', 'adb.exe'), true);
    }
    if (userProfile) {
      add(path.join(userProfile, 'platform-tools', 'adb.exe'), true);
    }
    add('C:\\platform-tools\\adb.exe', true);
    add('C:\\adb\\adb.exe', true);
    add(path.join(progFiles86, 'Minimal ADB and Fastboot', 'adb.exe'), true);

    return candidates;
  }

  startAdbServerDetached(adbPath) {
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        resolve(ok);
      };
      try {
        // stdio: 'ignore' prevents the background adb daemon on Windows from inheriting
        // Node.js stdout/stderr pipes and causing execFile to hang until timeout.
        const child = spawn(adbPath, ['start-server'], {
          windowsHide: true,
          detached: true,
          stdio: 'ignore',
        });
        child.on('error', () => done(false));
        child.on('exit', () => done(true));
        child.unref();
        setTimeout(() => done(true), 3000);
      } catch {
        done(false);
      }
    });
  }

  execAdb(adbPath, args, timeoutMs = 6000) {
    return new Promise((resolve) => {
      execFile(adbPath, args, { windowsHide: true, timeout: timeoutMs }, (err, stdout, stderr) => {
        resolve({
          ok: !err,
          stdout: String(stdout || ''),
          stderr: String(stderr || ''),
          error: err ? err.message : '',
        });
      });
    });
  }

  parseAdbDevices(stdout) {
    const lines = String(stdout || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('List of devices') && !l.startsWith('*'));

    return lines
      .map((line) => {
        const parts = line.split(/\s+/);
        return { id: parts[0] || '', state: parts[1] || '' };
      })
      .filter((d) => d.id && d.state);
  }

  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  openUsbForwardSocket(port) {
    return new Promise((resolve) => {
      this.closeUsbForwardClient();

      const socket = net.createConnection({ host: '127.0.0.1', port });
      socket.setNoDelay(true);

      let buffer = '';
      let handshakeConfirmed = false;
      let settled = false;
      let closed = false;

      const client = {
        transport: 'usb-forward',
        isOpen: () => !closed && !socket.destroyed && socket.writable,
        send: (str) => {
          if (!closed && !socket.destroyed && socket.writable) {
            try {
              socket.write(String(str).replace(/\r?\n/g, '') + '\n', 'utf8');
            } catch {
              // ignore write errors
            }
          }
        },
        close: () => {
          closed = true;
          try {
            socket.destroy();
          } catch {
            // ignore
          }
        },
      };

      const finish = (ok) => {
        if (settled) return;
        settled = true;
        resolve(ok);
      };

      const timer = setTimeout(() => {
        if (!handshakeConfirmed) {
          client.close();
          finish(false);
        }
      }, 2500);

      socket.on('data', (chunk) => {
        buffer += chunk.toString('utf8');
        let idx;
        while ((idx = buffer.indexOf('\n')) !== -1) {
          const line = buffer.slice(0, idx).trim();
          buffer = buffer.slice(idx + 1);
          if (!line) continue;
          try {
            const msg = JSON.parse(line);
            if (!handshakeConfirmed) {
              handshakeConfirmed = true;
              clearTimeout(timer);
              this.usbForwardClient = client;
              this.tablets.add(client);
              this.sendActiveProfile(client);
              client.send(JSON.stringify({ type: 'obs_state', ...this.obsState }));
              if (this.usbKeepaliveTimer) clearInterval(this.usbKeepaliveTimer);
              this.usbKeepaliveTimer = setInterval(() => {
                if (client.isOpen()) {
                  client.send(JSON.stringify({ type: 'ping' }));
                }
              }, 15000);
              finish(true);
            }
            if (msg.type === 'trigger' && msg.button) {
              this.executeAction(msg.button);
            }
          } catch {
            // ignore invalid JSON lines
          }
        }
      });

      socket.on('error', () => {
        clearTimeout(timer);
        closed = true;
        if (this.usbForwardClient === client) {
          this.tablets.delete(client);
          this.usbForwardClient = null;
        }
        finish(false);
      });

      socket.on('close', () => {
        clearTimeout(timer);
        closed = true;
        if (this.usbForwardClient === client) {
          this.tablets.delete(client);
          this.usbForwardClient = null;
        }
        finish(false);
      });
    });
  }

  startUsbAutoWatcher(port) {
    if (this.usbReconnectTimer) clearInterval(this.usbReconnectTimer);
    let attempts = 0;
    this.usbReconnectTimer = setInterval(async () => {
      attempts += 1;
      if (this.usbForwardClient && this.usbForwardClient.isOpen()) {
        clearInterval(this.usbReconnectTimer);
        this.usbReconnectTimer = null;
        return;
      }
      if (attempts > 45) {
        clearInterval(this.usbReconnectTimer);
        this.usbReconnectTimer = null;
        return;
      }
      const connected = await this.openUsbForwardSocket(port);
      if (connected && this.usbReconnectTimer) {
        clearInterval(this.usbReconnectTimer);
        this.usbReconnectTimer = null;
      }
    }, 2000);
  }

  async connectUsbDevice() {
    this.clearUsbTimers();
    const port = this.getPort();
    const candidates = this.getAdbCandidates();

    let workingAdb = null;
    let devices = [];

    for (const adbPath of candidates) {
      const started = await this.startAdbServerDetached(adbPath);
      if (!started) continue;

      let res = await this.execAdb(adbPath, ['devices'], 6000);
      if (!res.ok) continue;

      workingAdb = adbPath;
      devices = this.parseAdbDevices(res.stdout);

      // If daemon just restarted, give USB devices a moment to enumerate and re-check once
      if (devices.length === 0) {
        await this.sleep(1000);
        res = await this.execAdb(adbPath, ['devices'], 6000);
        if (res.ok) {
          devices = this.parseAdbDevices(res.stdout);
        }
      }

      if (devices.length > 0) {
        break;
      }
    }

    if (!workingAdb) {
      return {
        ok: false,
        message: 'USB sürücüsü (ADB) başlatılamadı. Uygulamayı yeniden başlatıp tekrar deneyin.',
      };
    }

    if (devices.length === 0) {
      return {
        ok: false,
        message:
          'ADB üzerinde bağlı cihaz görünmüyor. Kablonun veri aktarımını desteklediğinden ve tablette USB Hata Ayıklamanın açık olduğundan emin olun.',
      };
    }

    const unauthorized = devices.find((d) => d.state === 'unauthorized');
    if (unauthorized) {
      return {
        ok: false,
        message:
          'Tablette çıkan "USB Hata Ayıklamaya İzin Ver" uyarısını onaylayın ve tekrar butona basın.',
      };
    }

    const ready = devices.find((d) => d.state === 'device');
    if (!ready) {
      return {
        ok: false,
        message: `Cihaz hazır değil (${devices[0].state}). USB kablosunu çıkarıp tekrar takın.`,
      };
    }

    const deviceId = ready.id;

    // 1. Universal USB Forward bridge (works on Android 4.4 KitKat AND Android 5-15+)
    const fwdRes = await this.execAdb(
      workingAdb,
      ['-s', deviceId, 'forward', `tcp:${USB_FORWARD_PORT}`, `tcp:${USB_FORWARD_PORT}`],
      6000
    );

    // 2. Also set up ADB Reverse for Android 5.0+ devices (silently ignored on Android 4.4)
    const revRes = await this.execAdb(
      workingAdb,
      ['-s', deviceId, 'reverse', `tcp:${port}`, `tcp:${port}`],
      6000
    );

    if (fwdRes.ok) {
      const liveConnected = await this.openUsbForwardSocket(USB_FORWARD_PORT);
      if (liveConnected) {
        return {
          ok: true,
          deviceId,
          message: `USB bağlantısı kuruldu ve tablet bağlandı (${deviceId})! Tuşlar tablete gönderildi.`,
        };
      }
      // Tablet app might not be open yet — keep watching automatically for 90 seconds
      this.startUsbAutoWatcher(USB_FORWARD_PORT);
      return {
        ok: true,
        deviceId,
        message: `Cihaz bulundu (${deviceId}) ve USB tüneli açıldı. Şimdi tablette OXUS DECK uygulamasını açın; otomatik bağlanacak.`,
      };
    }

    if (revRes.ok) {
      return {
        ok: true,
        deviceId,
        message: `USB bağlantısı kuruldu (${deviceId}). Şimdi tablette "USB ile Bağlan" butonuna dokunun.`,
      };
    }

    return {
      ok: false,
      message: `Cihaz bulundu (${deviceId}) ancak USB köprüsü kurulamadı. Kabloyu çıkarıp tekrar takın.`,
    };
  }
}

module.exports = { OxusDesktopBridge };
