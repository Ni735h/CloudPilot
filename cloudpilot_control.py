#!/usr/bin/env python3
"""
CloudPilot local environment controller.

Run inside Ubuntu/WSL from the CloudPilot project folder:
    python cloudpilot_control.py

Then type: on, off, status, or quit.

You can also run:
    python cloudpilot_control.py on
    python cloudpilot_control.py off
    python cloudpilot_control.py status
"""

import os
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path

PROJECT_DIR = Path(__file__).resolve().parent
STATE_DIR = Path.home() / ".cloudpilot"
MOTO_PID_FILE = STATE_DIR / "moto.pid"
MOTO_LOG_FILE = STATE_DIR / "moto.log"
MOTO_HOST = "127.0.0.1"
MOTO_PORT = 5000

UBUNTU_SERVICES = ["cron", "nginx", "cloudpilot"]
WINDOWS_POSTGRES_SERVICE = "postgresql-x64-19"


def run_command(command, *, check=False):
    return subprocess.run(command, text=True, capture_output=True, check=check)


def systemctl(action, service):
    result = run_command(["sudo", "systemctl", action, service])
    if result.returncode == 0:
        print(f"[OK] {service}: {action}")
        return True
    message = (result.stderr or result.stdout).strip()
    print(f"[WARN] {service}: {message or 'command failed'}")
    return False


def windows_postgres(action):
    """Try to control the Windows PostgreSQL service from WSL."""
    verb = "Start-Service" if action == "start" else "Stop-Service"
    ps_command = (
        f"try {{ {verb} -Name '{WINDOWS_POSTGRES_SERVICE}' "
        f"-ErrorAction Stop; exit 0 }} "
        f"catch {{ Write-Error $_; exit 1 }}"
    )
    try:
        result = run_command(["powershell.exe", "-NoProfile", "-Command", ps_command])
    except FileNotFoundError:
        print("[WARN] powershell.exe unavailable; manage Windows PostgreSQL manually.")
        return False

    if result.returncode == 0:
        print(f"[OK] Windows PostgreSQL: {action}")
        return True

    detail = (result.stderr or result.stdout).strip()
    print(
        "[WARN] Could not control Windows PostgreSQL. "
        "You may need an elevated Windows PowerShell. "
        f"Details: {detail}"
    )
    return False


def moto_is_listening():
    try:
        with socket.create_connection((MOTO_HOST, MOTO_PORT), timeout=1):
            return True
    except OSError:
        return False


def start_moto():
    STATE_DIR.mkdir(parents=True, exist_ok=True)

    if moto_is_listening():
        print(f"[OK] Moto already listening at {MOTO_HOST}:{MOTO_PORT}")
        return True

    moto_command = shutil.which("moto_server")
    if moto_command:
        command = [moto_command, "-H", MOTO_HOST, "-p", str(MOTO_PORT)]
    else:
        # Fallback for environments where the console command is not on PATH.
        command = [
            sys.executable, "-m", "moto.server",
            "-H", MOTO_HOST, "-p", str(MOTO_PORT)
        ]

    log_handle = open(MOTO_LOG_FILE, "a", encoding="utf-8")
    try:
        process = subprocess.Popen(
            command,
            cwd=PROJECT_DIR,
            stdin=subprocess.DEVNULL,
            stdout=log_handle,
            stderr=subprocess.STDOUT,
            start_new_session=True,
        )
    except FileNotFoundError:
        log_handle.close()
        print("[ERROR] Moto is not installed in this Python environment.")
        print('Install it with: python -m pip install "moto[server]"')
        return False

    log_handle.close()
    time.sleep(2)

    if process.poll() is not None:
        print("[ERROR] Moto exited during startup. Recent log:")
        try:
            print(MOTO_LOG_FILE.read_text(encoding="utf-8")[-2500:])
        except OSError:
            pass
        return False

    MOTO_PID_FILE.write_text(str(process.pid), encoding="utf-8")
    print(f"[OK] Moto started (PID {process.pid}) at {MOTO_HOST}:{MOTO_PORT}")
    return True


def stop_moto():
    if not MOTO_PID_FILE.exists():
        if moto_is_listening():
            print("[WARN] Moto is listening, but this controller has no PID file.")
            print("[WARN] Leaving it untouched to avoid stopping an unrelated process.")
        else:
            print("[OK] Moto is already stopped.")
        return

    try:
        pid = int(MOTO_PID_FILE.read_text(encoding="utf-8").strip())
        os.kill(pid, 15)  # SIGTERM
        for _ in range(20):
            time.sleep(0.25)
            try:
                os.kill(pid, 0)
            except ProcessLookupError:
                break
        else:
            print(f"[WARN] Moto PID {pid} did not exit promptly.")
        print(f"[OK] Sent stop signal to Moto (PID {pid}).")
    except (ValueError, ProcessLookupError):
        print("[OK] Moto process was already stopped.")
    except PermissionError:
        print("[WARN] Permission denied while stopping Moto.")
        return
    finally:
        MOTO_PID_FILE.unlink(missing_ok=True)


def start_all():
    print("\n=== STARTING CLOUDPILOT ===")
    windows_postgres("start")
    start_moto()
    for service in ["cron", "nginx", "cloudpilot"]:
        systemctl("start", service)
    print("\nStartup commands completed. Check with: python cloudpilot_control.py status")


def stop_all():
    print("\n=== STOPPING CLOUDPILOT ===")
    # Stop the API before its dependencies.
    systemctl("stop", "cloudpilot")
    systemctl("stop", "nginx")
    systemctl("stop", "cron")
    stop_moto()
    windows_postgres("stop")
    print("\nShutdown commands completed.")


def show_status():
    print("\n=== CLOUDPILOT STATUS ===")
    for service in ["cloudpilot", "nginx", "cron"]:
        result = run_command(["systemctl", "is-active", service])
        status = result.stdout.strip() or "unknown"
        print(f"{service}: {status}")

    print(f"Moto ({MOTO_HOST}:{MOTO_PORT}): {'active' if moto_is_listening() else 'inactive'}")

    ps_command = (
        f"$s = Get-Service -Name '{WINDOWS_POSTGRES_SERVICE}' -ErrorAction SilentlyContinue; "
        "if ($null -eq $s) { 'not-found' } else { $s.Status.ToString().ToLower() }"
    )
    try:
        result = run_command(["powershell.exe", "-NoProfile", "-Command", ps_command])
        print(f"Windows PostgreSQL: {result.stdout.strip() or 'unknown'}")
    except FileNotFoundError:
        print("Windows PostgreSQL: unable to query from this WSL session")

    print("\nAPI health check:")
    try:
        result = run_command(["curl", "-fsS", "http://localhost/health"])
        print(result.stdout.strip() if result.returncode == 0 else "Health check failed.")
    except FileNotFoundError:
        print("curl is not installed.")


def main():
    if Path.cwd().resolve() != PROJECT_DIR.resolve():
        print(f"[INFO] Project folder: {PROJECT_DIR}")

    if len(sys.argv) > 1:
        choice = sys.argv[1].strip().lower()
    else:
        print("\nCloudPilot Environment Controller")
        choice = input("Type on / off / status / quit: ").strip().lower()

    if choice == "on":
        start_all()
    elif choice == "off":
        stop_all()
    elif choice == "status":
        show_status()
    elif choice in {"quit", "q", "exit"}:
        print("No changes made.")
    else:
        print("Unknown option. Use: on, off, status, or quit.")
        sys.exit(2)


if __name__ == "__main__":
    main()
