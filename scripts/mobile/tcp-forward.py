#!/usr/bin/env python3
"""Forward one TCP port from a LAN address to localhost.

The local API container publishes its port on 127.0.0.1 only. A phone on Wi-Fi
can reach the Mac's LAN address, not that loopback bind. This process listens
on the LAN address and copies bytes to the localhost listener.
"""

import os
import socket
import sys
import threading
import time


def pipe(source: socket.socket, dest: socket.socket) -> None:
    try:
        while True:
            data = source.recv(65536)
            if not data:
                break
            dest.sendall(data)
    except OSError:
        pass
    finally:
        for sock in (source, dest):
            try:
                sock.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass


def handle(client: socket.socket, target_host: str, target_port: int) -> None:
    try:
        remote = socket.create_connection((target_host, target_port))
    except OSError as error:
        print(f"tcp-forward: target {target_host}:{target_port} refused: {error}", file=sys.stderr)
        client.close()
        return
    left = threading.Thread(target=pipe, args=(client, remote), daemon=True)
    right = threading.Thread(target=pipe, args=(remote, client), daemon=True)
    left.start()
    right.start()
    left.join()
    right.join()
    client.close()
    remote.close()


def exit_when_parent_exits(parent_pid: int) -> None:
    while True:
        if os.getppid() != parent_pid:
            os._exit(0)
        time.sleep(0.2)


def main() -> None:
    if len(sys.argv) != 5:
        print(
            "usage: tcp-forward.py <listen-host> <listen-port> <target-host> <target-port>",
            file=sys.stderr,
        )
        sys.exit(2)
    listen_host = sys.argv[1]
    listen_port = int(sys.argv[2])
    target_host = sys.argv[3]
    target_port = int(sys.argv[4])
    server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    try:
        server.bind((listen_host, listen_port))
    except OSError as error:
        print(f"tcp-forward: cannot listen on {listen_host}:{listen_port}: {error}", file=sys.stderr)
        sys.exit(1)
    server.listen(50)
    threading.Thread(target=exit_when_parent_exits, args=(os.getppid(),), daemon=True).start()
    print(f"tcp-forward: {listen_host}:{listen_port} -> {target_host}:{target_port}", flush=True)
    while True:
        client, _addr = server.accept()
        threading.Thread(
            target=handle, args=(client, target_host, target_port), daemon=True
        ).start()


if __name__ == "__main__":
    main()
