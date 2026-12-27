/* Fixed editor tools. The generated JSON contains primitives only, never executable text. */
(function(root){
const roblox=String.raw`-- Save as a local Roblox Studio plugin. Choose city.json from the extracted ZIP.
local toolbar = plugin:CreateToolbar("ORIVANE")
local button = toolbar:CreateButton("Import ORIVANE city", "Load a local city.json model", "", "City")
local studio = game:GetService("StudioService")
local http = game:GetService("HttpService")
local history = game:GetService("ChangeHistoryService")
local function bounded(n, lo, hi)
    return type(n)=="number" and n>=lo and n<=hi
end
local function read(data)
    assert(#data<=1000000, "City file too large")
    local project = http:JSONDecode(data)
    assert(project.format=="orivane-blocks-1" and type(project.parts)=="table", "Invalid city")
    assert(#project.parts>0 and #project.parts<=4000, "Invalid part count")
    for _,v in ipairs(project.parts) do
        assert(bounded(v.x,-64,64) and bounded(v.y,-64,64) and bounded(v.z,-64,64), "Invalid center")
        assert(bounded(v.w,0.001,64) and bounded(v.h,0.001,64) and bounded(v.d,0.001,64), "Invalid size")
        assert(type(v.color)=="string" and v.color:match("^#%x%x%x%x%x%x$"), "Invalid color")
    end
    return project.parts
end
local busy = false
local function loadCity()
    local file = studio:PromptImportFileAsync({"json"})
    if not file then return end
    local items = read(file:GetBinaryContents())
    local recording = history:TryBeginRecording("OrivaneCityImport")
    assert(recording, "Finish the current editor operation first")
    local model = Instance.new("Model")
    local ok,err = pcall(function()
        model.Name = "ORIVANE City"
        for _,v in ipairs(items) do
            local part = Instance.new("Part")
            part.Name = "City Block"
            part.Anchored = true
            part.CanCollide = not v.detail
            part.Size = Vector3.new(v.w,v.h,v.d)*12
            part.Position = Vector3.new(v.x,v.y,v.z)*12
            part.Color = Color3.fromHex(v.color:sub(2))
            part.Material = Enum.Material.SmoothPlastic
            part.Parent = model
        end
        model.Parent = workspace
    end)
    if not ok then model:Destroy() end
    history:FinishRecording(recording,ok and Enum.FinishRecordingOperation.Commit or Enum.FinishRecordingOperation.Cancel)
    if not ok then error(err) end
end
button.Click:Connect(function()
    if busy then return end
    busy = true
    local ok,err = pcall(loadCity)
    busy = false
    if not ok then warn("ORIVANE import stopped",err) end
end)
`;
const unity=String.raw`// Place this file under Assets/Editor in Unity 6.
using System;
using System.IO;
using System.Collections.Generic;
using UnityEngine;
using UnityEditor;

public static class OrivaneCityImporter
{
    [Serializable] private class City { public string format; public Piece[] parts; }
    [Serializable] private class Piece { public float x,y,z,w,h,d; public string color; public bool detail; }
    static bool Valid(float n, float lo) => n >= lo && n <= 64;
    [MenuItem("Tools/ORIVANE/Import city")]
    static void Import()
    {
        string file = EditorUtility.OpenFilePanel("Choose city.json", "", "json");
        if (String.IsNullOrEmpty(file)) return;
        if (new FileInfo(file).Length > 1000000) throw new InvalidDataException("City file too large");
        City data = JsonUtility.FromJson<City>(File.ReadAllText(file));
        if (data == null || data.format != "orivane-blocks-1" || data.parts == null || data.parts.Length == 0 || data.parts.Length > 4000)
            throw new InvalidDataException("Invalid city");
        foreach (var b in data.parts)
        {
            if (b == null || !Valid(b.x,-64) || !Valid(b.y,-64) || !Valid(b.z,-64) ||
                !Valid(b.w,.001f) || !Valid(b.h,.001f) || !Valid(b.d,.001f) ||
                b.color == null || b.color.Length != 7 || !b.color.StartsWith("#") || !ColorUtility.TryParseHtmlString(b.color,out _))
                throw new InvalidDataException("Invalid city part");
        }
        Shader shader = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("HDRP/Lit") ?? Shader.Find("Standard");
        if (shader == null) throw new InvalidOperationException("No compatible shader");
        var materials = new Dictionary<string,Material>();
        Undo.IncrementCurrentGroup();
        int group = Undo.GetCurrentGroup();
        try
        {
            var root = new GameObject("ORIVANE City");
            Undo.RegisterCreatedObjectUndo(root,"Import ORIVANE city");
            foreach (var b in data.parts)
            {
                var obj = GameObject.CreatePrimitive(PrimitiveType.Cube);
                obj.name = "City block";
                obj.transform.SetParent(root.transform,false);
                obj.transform.localPosition = new Vector3(b.x,b.y,-b.z)*4f;
                obj.transform.localScale = new Vector3(b.w,b.h,b.d)*4f;
                if (b.detail) UnityEngine.Object.DestroyImmediate(obj.GetComponent<BoxCollider>());
                if (!materials.TryGetValue(b.color,out var material))
                {
                    ColorUtility.TryParseHtmlString(b.color,out var color);
                    material = new Material(shader){color=color,name="ORIVANE "+b.color};
                    materials.Add(b.color,material);
                    Undo.RegisterCreatedObjectUndo(material,"Create city material");
                }
                obj.GetComponent<MeshRenderer>().sharedMaterial = material;
            }
            Selection.activeGameObject = root;
            Undo.CollapseUndoOperations(group);
        }
        catch { Undo.RevertAllDownToGroup(group); throw; }
    }
}
`;
const unreal=String.raw`"""Run in the Unreal Editor with the Python Editor Script Plugin enabled."""
import json
from pathlib import Path
import unreal

def import_city(file):
    if file.stat().st_size > 1000000:
        raise ValueError("City file too large")
    data = json.loads(file.read_text(encoding="utf-8"))
    parts = data.get("parts")
    if data.get("format") != "orivane-blocks-1" or not isinstance(parts, list) or not 1 <= len(parts) <= 4000:
        raise ValueError("Invalid city")
    for item in parts:
        for field in ("x", "y", "z", "w", "h", "d"):
            n = item.get(field)
            low = .001 if field in ("w", "h", "d") else -64
            if type(n) not in (int, float) or not low <= n <= 64:
                raise ValueError("Invalid transform")
    cube = unreal.load_asset("/Engine/BasicShapes/Cube.Cube")
    api = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    if not cube:
        raise RuntimeError("Basic cube mesh unavailable")
    created = []
    with unreal.ScopedEditorTransaction("Import ORIVANE city"):
        try:
            for i, item in enumerate(parts):
                p = unreal.Vector(-400*item["z"], 400*item["x"], 400*item["y"])
                actor = api.spawn_actor_from_class(unreal.StaticMeshActor, p)
                if not actor:
                    raise RuntimeError("Editor could not place the mesh")
                created.append(actor)
                actor.static_mesh_component.set_static_mesh(cube)
                actor.set_actor_scale3d(unreal.Vector(4*item["d"],4*item["w"],4*item["h"]))
                actor.set_actor_label("City_%04d" % i)
                actor.set_folder_path("ORIVANE City")
        except Exception:
            for actor in reversed(created):
                api.destroy_actor(actor)
            raise
    return len(created)

if __name__ == "__main__":
    unreal.log("Imported %d ORIVANE blocks" % import_city(Path(__file__).with_name("city.json")))
`;
root.OrbitAdapters=Object.freeze({roblox,unity,unreal});
})(globalThis);
