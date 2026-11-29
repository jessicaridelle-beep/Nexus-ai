#!/usr/bin/env python3
"""ORIVANE local project handoff. No network service, remote commands or auto execution."""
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
    files = obj.get("files")
    if not isinstance(files, dict) or len(files) > 80:
        raise ValueError("Invalid project files")
    if dest.exists():
        raise ValueError("Choose a new destination folder; existing folders are never overwritten.")
    checked = []
    for name, value in files.items():
        path = PurePosixPath(name)
        if (not re.fullmatch(r"[\w./-]{1,100}", name) or path.is_absolute()
                or any(p in (".", "..") for p in name.split("/")) or "//" in name
                or any(p.endswith(".") or p.split(".")[0].upper() in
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
    a = parser.parse_args()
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
