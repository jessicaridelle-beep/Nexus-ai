#!/usr/bin/env python3
"""Read only selected source files over local MCP stdio or a loopback-only browser endpoint."""
import argparse
import json
from pathlib import Path
import sys
import re
from http.server import BaseHTTPRequestHandler, HTTPServer

ORIGIN = "https://jessicaridelle-beep.github.io"
REVISIONS = ("2025-03-26", "2025-06-18", "2025-11-25", "2026-07-28")
MAX_BODY = 16384
TOOLS = [
    {"name": "list_files", "description": "List the files approved at startup.",
     "inputSchema": {"type": "object", "properties": {}, "additionalProperties": False}},
    {"name": "read_file", "description": "Read an approved source by its numeric index.",
     "inputSchema": {"type": "object", "required": ["index"],
                     "properties": {"index": {"type": "integer", "minimum": 0}}, "additionalProperties": False}},
]
for tool in TOOLS:
    tool["annotations"] = {"readOnlyHint": True, "destructiveHint": False, "openWorldHint": False}


def snapshot(paths):
    if not 1 <= len(paths) <= 30:
        raise ValueError("Select 1–30 files explicitly.")
    result = []
    for path in paths:
        if (path.is_symlink() or not path.is_file() or path.stat().st_size > 120000
                or not re.fullmatch(r"[\w -][\w .-]*\.(?:md|txt|html|css|m?js|ts|jsx|tsx|py|lua|luau|cs|cpp|h|rs|go|java)", path.name, re.I)
                or re.search(r"password|secret|credential|private.key|token|\.env", path.name, re.I)):
            raise ValueError("Choose small plain source files without private keys or credentials.")
        with path.open("rb") as source:
            data = source.read(120001)
        if len(data) > 120000 or b"\0" in data:
            raise ValueError("File exceeds the limit or contains binary data.")
        text = data.decode("utf-8-sig")
        if re.search(r"BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY|(?:password|api[_-]?key|access[_-]?token)\s*[:=]\s*['\"][^'\"]{8,}", text, re.I):
            raise ValueError("Review this file for credentials before sharing.")
        result.append((path.name, text))
    return result


def rpc(data, files):
    envelope = {"jsonrpc": "2.0", "id": data.get("id") if isinstance(data, dict) else None}

    def err(code, message):
        return dict(envelope, error={"code": code, "message": message})

    if not isinstance(data, dict) or data.get("jsonrpc") != "2.0":
        return err(-32600, "Invalid JSON-RPC request.")
    method = data.get("method")
    params = data.get("params", {})
    if not isinstance(params, dict):
        return err(-32602, "Invalid parameters.")
    if "id" not in data:
        return None
    if method in ("initialize", "server/discover"):
        version = params.get("protocolVersion")
        value = {"protocolVersion": version if version in REVISIONS else "2025-11-25",
                 "serverInfo": {"name": "orivane-project", "version": "1.0"}, "capabilities": {"tools": {}}}
    elif method == "ping":
        value = {}
    elif method == "tools/list":
        value = {"tools": TOOLS}
    elif method == "tools/call":
        args = params.get("arguments", {})
        if not isinstance(args, dict):
            return err(-32602, "Choose an approved index.")
        if params.get("name") == "list_files" and not args:
            text = "\n".join(f"{i}  {name}  ({len(body)} chars)" for i, (name, body) in enumerate(files))
        elif params.get("name") == "read_file" and set(args) == {"index"}:
            n = args["index"]
            if type(n) is not int or not 0 <= n < len(files):
                return err(-32602, "Choose an approved index.")
            text = files[n][1]
        else:
            return err(-32602, "Unknown tool or invalid arguments.")
        value = {"content": [{"type": "text", "text": text}]}
    else:
        return err(-32601, "Method not supported.")
    return dict(envelope, result=value)


def parse(raw, files):
    try:
        if len(raw) > MAX_BODY:
            raise ValueError()
        return rpc(json.loads(raw), files)
    except (ValueError, RecursionError, UnicodeError):
        return {"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Invalid JSON."}}


def serve(files, port):
    class Handler(BaseHTTPRequestHandler):
        def setup(self):
            super().setup()
            self.connection.settimeout(8)

        def allowed(self):
            return (self.path == "/mcp" and self.headers.get("Origin") == ORIGIN and
                    self.headers.get("Host") == f"127.0.0.1:{port}")

        def reply(self, status, result=None):
            raw = b"" if result is None else json.dumps(result, ensure_ascii=False).encode()
            self.send_response(status)
            self.send_header("Access-Control-Allow-Origin", ORIGIN)
            self.send_header("Access-Control-Allow-Methods", "POST,OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type,MCP-Protocol-Version,Mcp-Method,Mcp-Name")
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def do_OPTIONS(self):
            if self.allowed():
                self.reply(204)
            else:
                self.send_error(403)

        def do_POST(self):
            if not self.allowed():
                return self.send_error(403)
            length = self.headers.get("Content-Length", "")
            if not length.isdecimal() or len(length) > 6 or not 0 < int(length) <= MAX_BODY:
                return self.send_error(413)
            if self.headers.get_content_type() != "application/json":
                return self.send_error(415)
            result = parse(self.rfile.read(int(length)), files)
            self.reply(200 if result else 202, result)

        def log_message(self, *_):
            pass

    with HTTPServer(("127.0.0.1", port), Handler) as server:
        print(f"Serving {len(files)} selected snapshots at http://127.0.0.1:{port}/mcp. Ctrl+C stops sharing.", file=sys.stderr)
        server.serve_forever()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("files", nargs="+", type=Path)
    parser.add_argument("--browser", action="store_true", help="Allow the ORIVANE website origin to read the selected text.")
    parser.add_argument("--port", type=int, default=8765)
    opts = parser.parse_args()
    files = snapshot(opts.files)
    if opts.browser:
        if not 1024 <= opts.port <= 65535:
            parser.error("Choose a port from 1024 to 65535.")
        print("All pages at", ORIGIN, "and local processes could read these snapshots while this runs.")
        print("\n".join(name for name, _ in files))
        if input("Share these reviewed files for this session? [y/N] ").strip().lower() == "y":
            serve(files, opts.port)
        return
    while raw := sys.stdin.buffer.readline(MAX_BODY + 1):
        if len(raw) > MAX_BODY:
            break
        result = parse(raw, files)
        if result is not None:
            print(json.dumps(result), flush=True)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
    except (OSError, ValueError, EOFError) as error:
        sys.exit(str(error))
