"""Mock of a Shelly 1 Gen3 relay for local development.

Answers the HTTP API of the device with one switch (id 0) and keeps its state in memory:
- Gen2+ RPC over GET  /rpc/<Method>?<params>   (Switch.Set, Switch.Toggle, Switch.GetStatus,
                                                Shelly.GetDeviceInfo, Shelly.GetStatus)
                                                the RPC API (WlanRelaisType.SHELLY_1_GEN3)
- Gen2+ RPC over POST /rpc/<Method> with the params as JSON, and POST /rpc with a JSON-RPC frame
- GET /shelly                                   device info
- GET /relay/0?turn=on|off|toggle               the Gen1 API (WlanRelaisType.SHELLY_1)

Only the standard library, so the image needs nothing but Python. See README.md.
"""

import json
import os
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qsl, urlsplit

PORT = int(os.environ.get("PORT", "80"))
MAC = os.environ.get("SHELLY_MAC", "8CBFEA9E1F20").upper()
DEVICE_ID = f"shelly1g3-{MAC.lower()}"

DEVICE_INFO = {
    "name": os.environ.get("SHELLY_NAME") or None,
    "id": DEVICE_ID,
    "mac": MAC,
    "slot": 0,
    "model": "S3SW-001X16EU",
    "gen": 3,
    "fw_id": "20261109-150519/2.2.0-g7968dca",
    "ver": "2.2.0",
    "app": "S1G3",
    "auth_en": False,
    "auth_domain": None,
}

_lock = threading.Lock()
_switch = {
    "output": os.environ.get("SHELLY_INITIAL_ON", "false").lower() == "true",
    "source": "init",
}


class RpcError(Exception):
    def __init__(self, http_status, code, message):
        super().__init__(message)
        self.http_status = http_status
        self.code = code
        self.message = message


def log(message):
    print(f"{time.strftime('%Y-%m-%d %H:%M:%S')} {message}", flush=True)


# ----------------------------------------------------------------------------
# switch


def switch_status():
    with _lock:
        return {
            "id": 0,
            "source": _switch["source"],
            "output": _switch["output"],
            "temperature": {"tC": 42.3, "tF": 108.1},
        }


def set_output(on, source):
    with _lock:
        was_on = _switch["output"]
        if on is None:  # toggle
            on = not was_on
        _switch["output"] = on
        _switch["source"] = source
    log(f"switch:0 {'ON ' if on else 'OFF'} (was {'on' if was_on else 'off'}, source {source})")
    return was_on


# ----------------------------------------------------------------------------
# rpc


def require_switch_id(params):
    if "id" not in params:
        raise RpcError(500, -103, "Missing required argument 'id'!")
    switch_id = params["id"]
    if not isinstance(switch_id, int) or isinstance(switch_id, bool):
        raise RpcError(500, -103, "Invalid argument 'id': expected number!")
    if switch_id != 0:
        raise RpcError(500, -105, f"Argument 'id', value {switch_id} not found!")


def rpc_switch_set(params):
    require_switch_id(params)
    if "on" not in params:
        raise RpcError(500, -103, "Missing required argument 'on'!")
    if not isinstance(params["on"], bool):
        raise RpcError(500, -103, "Invalid argument 'on': expected boolean!")
    return {"was_on": set_output(params["on"], "HTTP_in")}


def rpc_switch_toggle(params):
    require_switch_id(params)
    return {"was_on": set_output(None, "HTTP_in")}


def rpc_switch_get_status(params):
    require_switch_id(params)
    return switch_status()


RPC_METHODS = {
    "Switch.Set": rpc_switch_set,
    "Switch.Toggle": rpc_switch_toggle,
    "Switch.GetStatus": rpc_switch_get_status,
    "Shelly.GetDeviceInfo": lambda params: DEVICE_INFO,
    "Shelly.GetStatus": lambda params: {"switch:0": switch_status()},
}


def call_rpc(method, params):
    handler = RPC_METHODS.get(method)
    if handler is None:
        raise RpcError(404, 404, f"No handler for {method}")
    return handler(params)


def parse_query_params(query):
    # like the device: a value is read as JSON (on=true → True, id=0 → 0), else kept as text
    params = {}
    for key, value in parse_qsl(query, keep_blank_values=True):
        try:
            params[key] = json.loads(value)
        except ValueError:
            params[key] = value
    return params


# ----------------------------------------------------------------------------
# http


class ShellyHandler(BaseHTTPRequestHandler):
    server_version = "ShellyMock/1.0"

    def do_GET(self):
        url = urlsplit(self.path)
        if url.path == "/shelly":
            self.send_json(200, DEVICE_INFO)
        elif url.path.startswith("/rpc/"):
            self.answer_rpc(url.path[len("/rpc/"):], parse_query_params(url.query))
        elif url.path == "/relay/0":
            self.answer_gen1_relay(dict(parse_qsl(url.query)))
        else:
            self.send_text(404, "Not Found")

    def do_POST(self):
        url = urlsplit(self.path)
        try:
            body = self.read_json_body()
        except ValueError:
            self.send_json(400, {"code": -103, "message": "Invalid JSON body"})
            return
        if url.path.startswith("/rpc/"):
            self.answer_rpc(url.path[len("/rpc/"):], body)
        elif url.path == "/rpc":
            self.answer_rpc_frame(body)
        else:
            self.send_text(404, "Not Found")

    def answer_rpc(self, method, params):
        try:
            self.send_json(200, call_rpc(method, params))
        except RpcError as error:
            self.send_json(error.http_status, {"code": error.code, "message": error.message})

    def answer_rpc_frame(self, frame):
        response = {"id": frame.get("id"), "src": DEVICE_ID}
        try:
            response["result"] = call_rpc(frame.get("method"), frame.get("params") or {})
        except RpcError as error:
            response["error"] = {"code": error.code, "message": error.message}
        self.send_json(200, response)

    def answer_gen1_relay(self, params):
        turn = params.get("turn")
        if turn is not None:
            if turn not in ("on", "off", "toggle"):
                self.send_text(400, "Bad turn!")
                return
            set_output({"on": True, "off": False, "toggle": None}[turn], "http")
        self.send_json(200, {
            "ison": switch_status()["output"],
            "has_timer": False,
            "timer_started_at": 0,
            "timer_duration": 0,
            "timer_remaining": 0,
            "source": "http",
        })

    def read_json_body(self):
        length = int(self.headers.get("Content-Length") or 0)
        if length == 0:
            return {}
        body = json.loads(self.rfile.read(length))
        if not isinstance(body, dict):
            raise ValueError("body is not a JSON object")
        return body

    def send_json(self, status, payload):
        self.send(status, "application/json", json.dumps(payload).encode())

    def send_text(self, status, text):
        self.send(status, "text/plain", text.encode())

    def send(self, status, content_type, body):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format, *args):
        log(f"{self.client_address[0]} {format % args}")


if __name__ == "__main__":
    log(f"Shelly 1 Gen3 mock {DEVICE_ID} on port {PORT}, switch:0 {'on' if _switch['output'] else 'off'}")
    ThreadingHTTPServer(("", PORT), ShellyHandler).serve_forever()
