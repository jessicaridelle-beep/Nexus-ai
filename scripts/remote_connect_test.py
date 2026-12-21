"""Integration checks with a temporary local identity and synthetic files."""
import asyncio
import runpy
import time
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from cryptography.hazmat.primitives.asymmetric import rsa
import jwt
from starlette.testclient import TestClient

remote = runpy.run_path("orivane-connect.py")
config = dict(issuer="https://issuer.example.test/", resource="https://private.example.test/mcp",
              jwks="https://issuer.example.test/certs", owner="test-owner", client_id="demo-client")


class RemoteTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.key = rsa.generate_private_key(public_exponent=65537, key_size=2048)

    def setUp(self):
        self.access = remote["ProjectAccess"](**config)
        keys = patch.object(self.access.keys, "get_signing_key_from_jwt",
                            return_value=SimpleNamespace(key=self.key.public_key()))
        keys.start()
        self.addCleanup(keys.stop)

    def fixture(self, **changes):
        now = int(time.time())
        fields = dict(iss=config["issuer"], aud=config["resource"], exp=now+120, iat=now,
                      client_id=config["client_id"], sub=config["owner"], scope="project:read")
        return jwt.encode({**fields, **changes}, self.key, algorithm="RS256")

    def test_owner_and_scope(self):
        self.assertIsNotNone(asyncio.run(self.access.verify_token(self.fixture())))
        for change in (dict(scope="other"), dict(sub="other"), dict(client_id="another"), dict(aud="https://other.example.test/")):
            self.assertIsNone(asyncio.run(self.access.verify_token(self.fixture(**change))))

    def test_discovery_and_unauthenticated_request(self):
        app = remote["build"]([("sample.js", "hello")], self.access)
        with TestClient(app, base_url="https://private.example.test") as http:
            for ending in ("", "/mcp"):
                metadata = http.get("/.well-known/oauth-protected-resource" + ending).json()
                self.assertEqual(metadata["resource"], config["resource"])
                self.assertEqual(metadata["scopes_supported"], ["project:read"])
            response = http.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"})
            self.assertEqual(response.status_code, 401)
            self.assertIn("resource_metadata", response.headers["WWW-Authenticate"])

    def test_approved_read_and_search(self):
        app = remote["build"]([("sample.js", "Hello\nWorld")], self.access)
        with TestClient(app, base_url="https://private.example.test") as http:
            headers = {"Accept":"application/json, text/event-stream", "Authorization":"Bearer " + self.fixture()}
            def call(method, params=None):
                response = http.post("/mcp", headers=headers, json={"jsonrpc": "2.0", "id": 1,
                                     "method": method, "params": params or {}})
                self.assertEqual(response.status_code, 200)
                return response.json()["result"]
            tools = call("tools/list")["tools"]
            self.assertEqual({x["name"] for x in tools}, {"list_files", "read_file", "find_text"})
            self.assertTrue(all(x["annotations"]["readOnlyHint"] for x in tools))
            result = call("tools/call", {"name":"read_file", "arguments":{"index":0, "offset":6}})
            self.assertEqual(result["structuredContent"]["text"], "World")
            result = call("tools/call", {"name":"find_text", "arguments":{"query":"world"}})
            self.assertEqual(result["structuredContent"]["result"][0]["line"], 2)


if __name__ == "__main__":
    unittest.main()
