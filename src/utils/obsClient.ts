/**
 * Minimal browser-compatible OBS WebSocket v5 client (RFC-compliant SHA-256 auth)
 * Enables live testing against a local OBS Studio 28+ instance on ws://127.0.0.1:4455
 */

export interface ObsConnectionCallbacks {
  onStatusChange: (status: 'disconnected' | 'connecting' | 'connected' | 'error', message: string) => void;
  onSceneChanged?: (sceneName: string) => void;
  onScenesLoaded?: (scenes: string[]) => void;
}

async function computeObsAuth(password: string, salt: string, challenge: string): Promise<string> {
  const enc = new TextEncoder();
  const firstHash = await crypto.subtle.digest('SHA-256', enc.encode(password + salt));
  const secret = btoa(String.fromCharCode(...new Uint8Array(firstHash)));
  const secondHash = await crypto.subtle.digest('SHA-256', enc.encode(secret + challenge));
  return btoa(String.fromCharCode(...new Uint8Array(secondHash)));
}

export class ObsWebSocketBridge {
  private ws: WebSocket | null = null;
  private reqCounter = 1;
  private callbacks: ObsConnectionCallbacks;

  constructor(callbacks: ObsConnectionCallbacks) {
    this.callbacks = callbacks;
  }

  public isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  public connect(host: string, port: number, password: string): void {
    this.disconnect();
    const url = `ws://${host}:${port}`;
    this.callbacks.onStatusChange('connecting', `${url} adresine bağlanılıyor...`);

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data);
          // OpCode 0: Hello
          if (msg.op === 0) {
            const identifyPayload: Record<string, unknown> = { rpcVersion: 1 };
            if (msg.d?.authentication) {
              if (!password) {
                this.callbacks.onStatusChange('error', 'OBS WebSocket şifresi gerekiyor.');
                ws.close();
                return;
              }
              identifyPayload.authentication = await computeObsAuth(
                password,
                msg.d.authentication.salt,
                msg.d.authentication.challenge
              );
            }
            ws.send(JSON.stringify({ op: 1, d: identifyPayload }));
          }
          // OpCode 2: Identified
          if (msg.op === 2) {
            this.callbacks.onStatusChange('connected', `OBS Studio (${host}:${port}) bağlı`);
            this.sendRequest('GetSceneList', {});
          }
          // OpCode 5: Event
          if (msg.op === 5 && msg.d?.eventType === 'CurrentProgramSceneChanged') {
            this.callbacks.onSceneChanged?.(msg.d.eventData?.sceneName);
          }
          // OpCode 7: RequestResponse
          if (msg.op === 7 && msg.d?.requestType === 'GetSceneList' && msg.d?.responseData?.scenes) {
            const names = (msg.d.responseData.scenes as { sceneName: string }[])
              .map((s) => s.sceneName)
              .reverse();
            if (names.length > 0) {
              this.callbacks.onScenesLoaded?.(names);
            }
            if (msg.d.responseData.currentProgramSceneName) {
              this.callbacks.onSceneChanged?.(msg.d.responseData.currentProgramSceneName);
            }
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => {
        this.callbacks.onStatusChange(
          'error',
          'OBS WebSocket’e ulaşılamadı. PC’nizde OBS WebSocket v5 açık değilse veya tarayıcı HTTPS kısıtı varsa simülasyon modunda devam edebilirsiniz.'
        );
      };

      ws.onclose = (ev) => {
        if (this.ws === ws) {
          this.ws = null;
          if (ev.code !== 1000) {
            this.callbacks.onStatusChange('disconnected', 'OBS bağlantısı kapalı (Simülasyon aktif)');
          }
        }
      };
    } catch {
      this.callbacks.onStatusChange(
        'error',
        'Tarayıcı güvenlik kısıtı nedeniyle doğrudan yerel WebSocket açılamadı. İndirilen PC programı bu kısıt olmadan doğrudan bağlanır.'
      );
    }
  }

  public sendRequest(requestType: string, requestData: Record<string, unknown> = {}): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    const requestId = `oxus-${this.reqCounter++}`;
    this.ws.send(
      JSON.stringify({
        op: 6,
        d: { requestType, requestId, requestData },
      })
    );
    return true;
  }

  public disconnect(): void {
    if (this.ws) {
      this.ws.close(1000);
      this.ws = null;
    }
    this.callbacks.onStatusChange('disconnected', 'Bağlı değil (Yerel simülasyon aktif)');
  }
}
