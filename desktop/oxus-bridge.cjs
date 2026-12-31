const fs = require('fs');
const path = require('path');
const http = require('http');
const os = require('os');
const dgram = require('dgram');
const crypto = require('crypto');
const { exec, execFile } = require('child_process');
const WebSocket = require('ws');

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
      for (const net of nets[name] || []) {
        if (net.family === 'IPv4' && !net.internal) {
          return net.address;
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
      try {
        const remoteIp = (req.socket && req.socket.remoteAddress) || '';
        const isLocalUsb =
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

      this.tablets.add(ws);
      this.sendActiveProfile(ws);
      ws.send(JSON.stringify({ type: 'obs_state', ...this.obsState }));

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

      ws.on('close', () => this.tablets.delete(ws));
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

    this.connectObs();
  }

  stop() {
    if (this.udpInterval) clearInterval(this.udpInterval);
    try {
      if (this.udp) this.udp.close();
      if (this.obsWs) this.obsWs.close();
      if (this.wss) this.wss.close();
      if (this.server) this.server.close();
    } catch {
      // ignore
    }
  }

  syncWorkspace(workspace) {
    this.workspace = workspace;
    try {
      fs.writeFileSync(this.profileFile, JSON.stringify(workspace, null, 2), 'utf8');
    } catch {
      // ignore write failures
    }
    this.tablets.forEach((ws) => this.sendActiveProfile(ws));
    return { ok: true, connectedDevices: this.tablets.size };
  }

  sendActiveProfile(ws) {
    if (!this.workspace || !this.workspace.profiles || ws.readyState !== WebSocket.OPEN) return;
    const active =
      this.workspace.profiles.find((p) => p.id === this.workspace.activeProfileId) ||
      this.workspace.profiles[0];
    if (active) {
      ws.send(JSON.stringify({ type: 'sync_profile', profile: active }));
    }
  }

  broadcastObsState() {
    const str = JSON.stringify({ type: 'obs_state', ...this.obsState });
    this.tablets.forEach((ws) => {
      if (ws.readyState === WebSocket.OPEN) ws.send(str);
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

  runPowerShell(script) {
    if (process.platform !== 'win32') return;
    const encoded = Buffer.from(script, 'utf16le').toString('base64');
    exec(`powershell -NoProfile -NonInteractive -EncodedCommand ${encoded}`);
  }

  sendVirtualKey(vkCode) {
    this.runPowerShell(`
      Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class K { [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo); }'
      [K]::keybd_event(${vkCode}, 0, 0, [UIntPtr]::Zero)
      [K]::keybd_event(${vkCode}, 0, 2, [UIntPtr]::Zero)
    `);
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
          this.runPowerShell(
            `$ws = New-Object -ComObject WScript.Shell; $ws.SendKeys('${keys.replace(/'/g, "''")}')`
          );
        }
        break;
      case 'pc_system':
        if (btn.systemCommand === 'lock_pc' && process.platform === 'win32') {
          exec('rundll32.exe user32.dll,LockWorkStation');
        } else if (btn.systemCommand === 'screenshot') {
          this.runPowerShell(
            `Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('+{PRTSC}')`
          );
        } else if (btn.systemCommand === 'show_desktop') {
          this.runPowerShell(`(New-Object -ComObject Shell.Application).MinimizeAll()`);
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

  getAdbPath() {
    const candidates = [
      path.join(__dirname.replace('app.asar', 'app.asar.unpacked'), 'bin', 'adb', 'adb.exe'),
      path.join(__dirname, 'bin', 'adb', 'adb.exe'),
    ];
    for (const p of candidates) {
      if (fs.existsSync(p)) return p;
    }
    return 'adb';
  }

  connectUsbDevice() {
    const adbPath = this.getAdbPath();
    const port = this.getPort();
    return new Promise((resolve) => {
      execFile(adbPath, ['devices'], { windowsHide: true, timeout: 8000 }, (err, stdout) => {
        if (err) {
          resolve({
            ok: false,
            message: 'USB sürücüsü (ADB) başlatılamadı. Kablonuzu ve USB Hata Ayıklama ayarını kontrol edin.',
          });
          return;
        }
        const lines = String(stdout || '')
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l && !l.startsWith('List of devices') && !l.startsWith('*'));

        if (lines.length === 0) {
          resolve({
            ok: false,
            message: 'USB ile bağlı Android cihaz bulunamadı. Kabloyu takıp USB Hata Ayıklamayı açın.',
          });
          return;
        }

        const unauthorized = lines.find((l) => l.includes('unauthorized'));
        if (unauthorized) {
          resolve({
            ok: false,
            message: 'Tablette çıkan "USB Hata Ayıklamaya İzin Ver" uyarısını onaylayın ve tekrar basın.',
          });
          return;
        }

        const readyLine = lines.find((l) => /\sdevice$/.test(l));
        if (!readyLine) {
          resolve({
            ok: false,
            message: 'Cihaz hazır değil. USB kablosunu çıkarıp tekrar takın.',
          });
          return;
        }

        const deviceId = readyLine.split(/\s+/)[0];
        execFile(
          adbPath,
          ['-s', deviceId, 'reverse', `tcp:${port}`, `tcp:${port}`],
          { windowsHide: true, timeout: 8000 },
          (revErr) => {
            if (revErr) {
              resolve({
                ok: false,
                message: 'USB köprüsü kurulamadı. Tablette USB Hata Ayıklamanın açık olduğundan emin olun.',
              });
              return;
            }
            resolve({
              ok: true,
              deviceId,
              message: `USB bağlantısı kuruldu (${deviceId}). Şimdi tablette "USB ile Bağlan" butonuna dokunun.`,
            });
          }
        );
      });
    });
  }
}

module.exports = { OxusDesktopBridge };
