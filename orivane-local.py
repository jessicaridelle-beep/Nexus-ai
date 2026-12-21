#!/usr/bin/env python3
"""ORIVANE local project handoff. Explicit local tools and an optional loopback-only model server."""
import argparse
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys

TOOLS = {"python": sys.executable, "java": "java", "lua": "lua",
         "blender": "blender", "codex": "codex", "unity": "Unity",
         "unreal": "UnrealEditor"}

def locate(tool, explicit=None):
    if explicit:
        path = Path(explicit).expanduser().resolve()
        if not path.is_file():
            raise ValueError("Executable not found: " + str(path))
        return str(path)
    found = shutil.which(TOOLS[tool])
    if found:
        return found
    if os.name == "nt":
        pf = Path(os.environ.get("ProgramFiles", r"C:\Program Files"))
        patterns = {"blender": ["Blender Foundation/Blender */blender.exe"],
                    "unity": ["Unity/Hub/Editor/*/Editor/Unity.exe"],
                    "unreal": ["Epic Games/UE_*/Engine/Binaries/Win64/UnrealEditor.exe"]}
        choices = sorted((p for pattern in patterns.get(tool, []) for p in pf.glob(pattern)), reverse=True)
        if choices:
            return str(choices[0])
    return None

def import_project(source, dest):
    if source.stat().st_size > 8_000_000:
        raise ValueError("Project JSON too large")
    obj = json.loads(source.read_text(encoding="utf-8-sig"))
    files = obj.get("files") if isinstance(obj, dict) else None
    if not isinstance(files, dict) or not 1 <= len(files) <= 80:
        raise ValueError("Invalid project files")
    if dest.exists():
        raise ValueError("Choose a new destination folder; existing folders are never overwritten.")
    checked = []
    for name, value in files.items():
        path = PurePosixPath(name)
        if (not re.fullmatch(r"[\w .()/-]{1,180}", name) or path.is_absolute()
                or any(not p or p != p.strip() or p in (".", "..") for p in name.split("/")) or "//" in name
                or any(p.endswith(".") or p.split(".")[0].rstrip().upper() in
                       {"CON", "PRN", "AUX", "NUL", *("COM"+str(i) for i in range(1,10)),
                        *("LPT"+str(i) for i in range(1,10))} for p in path.parts)
                or not isinstance(value, str) or len(value) > 250000):
            raise ValueError("Unsafe or invalid file: " + name)
        checked.append((path, value))
    names = [str(p).casefold() for p, _ in checked]
    if len(set(names)) != len(names) or any(
        name.startswith(other + "/") for name in names for other in names if name != other):
        raise ValueError("Conflicting file paths")
    dest.mkdir(parents=True, exist_ok=False)
    for path, value in checked:
        target = dest.joinpath(*path.parts)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(value, encoding="utf-8")
    print("Imported", len(checked), "files into", dest)

def available_gpus():
    """Report available NVIDIA devices only when starting a model server."""
    tool = shutil.which("nvidia-smi")
    if not tool:
        return []
    try:
        result = subprocess.run(
            [tool, "--query-gpu=index,memory.free,utilization.gpu", "--format=csv,noheader,nounits"],
            check=True, capture_output=True, timeout=4, text=True)
        return [tuple(map(int, row.split(","))) for row in result.stdout.splitlines() if row.strip()]
    except (OSError, ValueError, subprocess.SubprocessError):
        return []


def server_options(model, gpus, gaming=False, speculative=False, port=8080, draft=None, multi_gpu=False):
    if model.suffix.lower() != ".gguf" or not model.is_file() or not 1024 <= port <= 65535:
        raise ValueError("Choose a local GGUF model and a port from 1024 to 65535.")
    reserve = 4096 if gaming else 1536
    need = model.stat().st_size / 1048576
    if draft is not None:
        if draft.suffix.lower() != ".gguf" or not draft.is_file() or draft.samefile(model):
            raise ValueError("Choose a separate compatible GGUF draft model.")
        need += draft.stat().st_size / 1048576 + 512
    # Keep capacity and order consistent with CUDA_VISIBLE_DEVICES.
    candidates = sorted(((free - reserve, util, index) for index, free, util in gpus
                         if free > reserve and (not gaming or util < 40)),
                        key=lambda item: item[0] - item[1] * 32, reverse=True)
    device = next((index for free, util, index in candidates if free >= need), None)
    split = multi_gpu and len(candidates) >= 2 and sum(x[0] for x in candidates) >= need
    if split:
        device = ",".join(str(index) for free, util, index in candidates)
    args = ["--model", str(model), "--host", "127.0.0.1", "--port", str(port),
            "--ctx-size", "4096" if gaming else "8192", "--parallel", "1" if gaming else "2",
            "--threads", "4" if gaming else "8", "--n-gpu-layers", "auto" if device is not None else "0"]
    if split:
        args += ["--split-mode", "layer", "--tensor-split", ",".join(str(x[0]) for x in candidates)]
    if draft is not None:
        args += ["--spec-type", "draft-simple", "--model-draft", str(draft)]
        if device is None:
            args += ["--gpu-layers-draft", "0"]
    elif speculative:
        args += ["--spec-type", "ngram-simple"]
    return device, args


def serve_model(opts):
    exe = shutil.which("llama-server")
    if not exe:
        raise ValueError("Install llama.cpp with llama-server on PATH before using serve.")
    devices = available_gpus()
    draft = getattr(opts, "draft_model", None)
    gpu, args = server_options(opts.model.resolve(), devices, opts.gaming, opts.speculative, opts.port,
                               draft.resolve() if draft else None, getattr(opts, "multi_gpu", False))
    env = os.environ.copy()
    if gpu is not None:
        env["CUDA_VISIBLE_DEVICES"] = str(gpu)
    else:
        env["CUDA_VISIBLE_DEVICES"] = ""
    if draft:
        print("Draft model:", draft)
    print("Selected", "CPU" if gpu is None else f"NVIDIA GPU {gpu}", "for this launch.")
    print("Model:", opts.model, "· local endpoint:", f"http://127.0.0.1:{opts.port}/v1")
    print("Only start trusted models. Local apps and browser origins allowed by llama-server can use the model until you stop it.")
    if input("Start inference? [y/N] ").strip().lower() != "y":
        return 0
    return subprocess.call([exe, *args], env=env, shell=False)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="action", required=True)
    imp = sub.add_parser("import")
    imp.add_argument("source", type=Path)
    imp.add_argument("destination", type=Path)
    sub.add_parser("check")
    run = sub.add_parser("run")
    run.add_argument("tool", choices=["python","java","lua"])
    run.add_argument("project", type=Path)
    run.add_argument("file")
    op = sub.add_parser("open")
    op.add_argument("tool", choices=["blender","codex","unity","unreal"])
    op.add_argument("project", type=Path)
    for p in (run, op):
        p.add_argument("--exe", help="Path to installed executable")
    server = sub.add_parser("serve", help="Start a local llama.cpp model for Connect")
    server.add_argument("model", type=Path)
    server.add_argument("--port", type=int, default=8080)
    server.add_argument("--gaming", action="store_true")
    spec = server.add_mutually_exclusive_group()
    spec.add_argument("--speculative", action="store_true", help="Try n-gram speculation")
    spec.add_argument("--draft-model", type=Path, help="Compatible smaller local GGUF for draft decoding")
    server.add_argument("--multi-gpu", action="store_true", help="Split layers across available NVIDIA GPUs")
    a = parser.parse_args()
    if a.action == "serve":
        return serve_model(a)
    if a.action == "check":
        for t in TOOLS:
            print(t + ":", locate(t) or "not detected (use --exe if installed)")
        return 0
    if a.action == "import":
        import_project(a.source, a.destination.resolve())
        return 0
    project = a.project.resolve(strict=True)
    if not project.is_dir():
        raise ValueError("Project must be a directory")
    exe = locate(a.tool, a.exe)
    if not exe:
        raise ValueError("Tool not detected; install it or supply --exe.")
    cmd = [exe]
    if a.action == "run":
        source = (project / a.file).resolve(strict=True)
        if not source.is_relative_to(project) or not source.is_file():
            raise ValueError("Choose a file inside the project")
        extension = {"python":".py","java":".java","lua":".lua"}[a.tool]
        if source.suffix.lower() != extension:
            raise ValueError("Expected "+extension+" source file")
        cmd.append(str(source))
    elif a.tool == "unity":
        if not (project / "ProjectSettings" / "ProjectVersion.txt").is_file():
            raise ValueError("Open an existing Unity project created in Unity Hub first.")
        cmd += ["-projectPath", str(project)]
    elif a.tool == "unreal":
        projects = list(project.glob("*.uproject"))
        if len(projects) != 1:
            raise ValueError("Choose a folder containing exactly one .uproject file.")
        cmd.append(str(projects[0]))
    elif a.tool == "blender":
        cmd += ["--disable-autoexec"]
    print("Project:", project)
    print("Launch:", subprocess.list2cmdline(cmd))
    print("Only run code or projects you trust. Native tools have local access.")
    if input("Launch this tool? [y/N] ").strip().lower() != "y":
        print("Cancelled.")
        return 0
    return subprocess.call(cmd, cwd=project, shell=False)

if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError, EOFError) as error:
        print("ORIVANE:", error, file=sys.stderr)
        sys.exit(1)
