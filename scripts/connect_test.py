import json
import runpy
import sys
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

local = runpy.run_path("orivane-local.py")
mcp = runpy.run_path("orivane-mcp.py")
blender = runpy.run_path("blender-import.py")


class ConnectTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.directory = Path(directory.name)

    def test_export_import(self):
        src = self.directory / "fixture.orivane.json"
        dest = self.directory / "Unpacked"
        files = {"My UI (demo)/a.js": "const x=1;", "README.md": "# My UI"}
        src.write_text(json.dumps({"files": files}))
        local["import_project"](src, dest)
        for name, value in files.items():
            self.assertEqual((dest / name).read_text(), value)
        with self.assertRaises(ValueError):
            local["import_project"](src, dest)
        for invalid in ("parent/../a.js", "app /test.py", "CON.js", " /bad.go"):
            src.write_text(json.dumps({"files": {invalid: "sample"}}))
            with self.assertRaises(ValueError):
                local["import_project"](src, self.directory / "Rejected")
            self.assertFalse((self.directory / "Rejected").exists())

    def test_device_selection(self):
        model = self.directory / "fixture.gguf"
        model.touch()
        run = local["server_options"]
        gpu, args = run(model, [(0, 7600, 90), (1, 6900, 5)], speculative=True)
        self.assertEqual(gpu, 1)
        self.assertIn("127.0.0.1", args)
        self.assertIn("ngram-simple", args)
        gpu, args = run(model, [(0, 8500, 73)], gaming=True)
        self.assertIsNone(gpu)
        self.assertEqual(args[args.index("--n-gpu-layers") + 1], "0")
        self.assertNotIn("--spec-type", args)
        with self.assertRaises(ValueError):
            run(model, [], port=0)

    def test_draft_model_and_multi_gpu(self):
        target = self.directory / "large.gguf"
        draft = self.directory / "small.gguf"
        target.touch()
        draft.touch()
        run = local["server_options"]
        gpu, args = run(target, [(0, 7000, 30), (1, 9600, 15)], draft=draft, multi_gpu=True)
        self.assertEqual(gpu, "1,0")
        self.assertEqual(args[args.index("--tensor-split") + 1], "8064,5464")
        self.assertEqual(args[args.index("--model-draft") + 1], str(draft))
        self.assertIn("draft-simple", args)
        self.assertNotIn("ngram-simple", args)
        gpu, args = run(target, [(0, 9000, 75), (1, 9000, 8)], gaming=True, multi_gpu=True)
        self.assertEqual(gpu, 1)
        self.assertNotIn("--tensor-split", args)
        with self.assertRaises(ValueError):
            run(target, [], draft=target)

    def test_server_decline(self):
        model = self.directory / "fixture.gguf"
        model.touch()
        options = type("Args", (), dict(model=model, gaming=False, speculative=False, port=8080))
        with patch("shutil.which", return_value="llama-server"), patch("subprocess.run", side_effect=OSError()), \
                patch("subprocess.call") as launch, patch("builtins.input", return_value="n"):
            self.assertEqual(local["serve_model"](options), 0)
            launch.assert_not_called()

    def test_stdio(self):
        src = self.directory / "sample.js"
        src.write_text("export const x = 4;")
        requests = [
            ("initialize", {"protocolVersion": "2025-11-25"}),
            ("tools/list", {}), ("tools/call", {"name": "list_files"}),
            ("tools/call", {"name": "read_file", "arguments": {"index": 0}}),
            ("tools/call", {"name": "read_file", "arguments": {"index": -1}})]
        payload = "".join(json.dumps({"jsonrpc": "2.0", "id": n, "method": method, "params": params}) + "\n"
                          for n, (method, params) in enumerate(requests))
        result = subprocess.run([sys.executable, "orivane-mcp.py", str(src)], input=payload, text=True,
                                check=True, capture_output=True, timeout=5)
        replies = [json.loads(line) for line in result.stdout.splitlines()]
        self.assertEqual(replies[0]["result"]["protocolVersion"], "2025-11-25")
        self.assertTrue(all(x["annotations"]["readOnlyHint"] for x in replies[1]["result"]["tools"]))
        self.assertIn("sample.js", replies[2]["result"]["content"][0]["text"])
        self.assertEqual(replies[3]["result"]["content"][0]["text"], src.read_text())
        self.assertIn("error", replies[4])

    def test_local_read_limits(self):
        for name, value in [("secret.txt", "sample"), ("sample.py", "x" * 120001), ("test.js", "\0")]:
            p = self.directory / name
            p.write_text(value)
            with self.assertRaises(ValueError):
                mcp["snapshot"]([p])

    def test_blender_checks(self):
        p = self.directory / "example.json"
        entry = dict(type="Cube", color="#ffaa00", x=1, name="Test")
        p.write_text(json.dumps(dict(format="orivane-shapes-1", objects=[entry])))
        self.assertEqual(blender["shapes"](p)[0][0], "Cube")
        entry["type"] = "Texture"
        p.write_text(json.dumps(dict(format="orivane-shapes-1", objects=[entry])))
        with self.assertRaises(ValueError):
            blender["shapes"](p)


if __name__ == "__main__":
    unittest.main()
