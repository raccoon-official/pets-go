import type { Server as HttpServer } from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import { getUserFromCookieHeader, type PublicUser } from './auth.ts';
import type { RealtimeEvent } from '../src/types.ts';

interface ClientMeta {
  ws: WebSocket;
  user: PublicUser | null;
}

class RealtimeHub {
  private wss: WebSocketServer | null = null;
  private clients = new Set<ClientMeta>();

  attach(server: HttpServer): void {
    this.wss = new WebSocketServer({ noServer: true });

    server.on('upgrade', (request, socket, head) => {
      const urlPath = (request.url || '').split('?')[0];
      if (urlPath !== '/ws') {
        return;
      }

      const origin = request.headers.origin;
      const host =
        (request.headers['x-forwarded-host'] as string) || request.headers.host;

      if (origin && host) {
        try {
          const originHost = new URL(origin).host;
          if (originHost !== host) {
            socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
            socket.destroy();
            return;
          }
        } catch {
          socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
          socket.destroy();
          return;
        }
      }

      this.wss!.handleUpgrade(request, socket, head, (ws) => {
        const user = getUserFromCookieHeader(request.headers.cookie);
        const client: ClientMeta = { ws, user };
        this.clients.add(client);

        ws.on('close', () => {
          this.clients.delete(client);
        });

        ws.on('error', () => {
          this.clients.delete(client);
        });

        ws.send(
          JSON.stringify({
            type: 'connected',
            authenticated: Boolean(user),
          })
        );
      });
    });
  }

  broadcastAll(event: RealtimeEvent): void {
    const payload = JSON.stringify(event);
    for (const client of this.clients) {
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(payload);
      }
    }
  }

  sendToUser(userId: string, event: RealtimeEvent): void {
    const payload = JSON.stringify(event);
    for (const client of this.clients) {
      if (
        client.ws.readyState === WebSocket.OPEN &&
        client.user?.id === userId
      ) {
        client.ws.send(payload);
      }
    }
  }

  sendToOwners(event: RealtimeEvent): void {
    const payload = JSON.stringify(event);
    for (const client of this.clients) {
      if (
        client.ws.readyState === WebSocket.OPEN &&
        client.user?.role === 'owner'
      ) {
        client.ws.send(payload);
      }
    }
  }
}

export const realtimeHub = new RealtimeHub();
