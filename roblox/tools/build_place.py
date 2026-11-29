#!/usr/bin/env python3
"""Собирает Ulitsa87.rbxlx (файл места для Roblox Studio) из папки src.

Запуск:  python3 roblox/tools/build_place.py
Раскладка та же, что в default.project.json (для Rojo):
  src/shared  -> ReplicatedStorage.Shared
  src/server  -> ServerScriptService.Server
  src/client  -> StarterPlayer.StarterPlayerScripts
Имена файлов: X.server.luau -> Script, X.client.luau -> LocalScript, X.luau -> ModuleScript.
"""

import itertools
import pathlib
import xml.etree.ElementTree as ET
from xml.sax.saxutils import escape

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
OUT = ROOT / "Ulitsa87.rbxlx"

_ids = itertools.count(1)


def cdata(text: str) -> str:
    return "<![CDATA[" + text.replace("]]>", "]]]]><![CDATA[>") + "]]>"


def item(class_name: str, name: str, children=(), source=None) -> str:
    props = [f'<string name="Name">{escape(name)}</string>']
    if source is not None:
        props.append(f'<ProtectedString name="Source">{cdata(source)}</ProtectedString>')
    referent = f"RBX{next(_ids):08X}"
    return (
        f'<Item class="{class_name}" referent="{referent}">'
        f'<Properties>{"".join(props)}</Properties>{"".join(children)}</Item>'
    )


def scripts_in(folder: pathlib.Path) -> list:
    result = []
    for path in sorted(folder.glob("*.luau")):
        source = path.read_text(encoding="utf-8")
        name = path.name
        if name.endswith(".server.luau"):
            result.append(item("Script", name[: -len(".server.luau")], source=source))
        elif name.endswith(".client.luau"):
            result.append(item("LocalScript", name[: -len(".client.luau")], source=source))
        else:
            result.append(item("ModuleScript", name[: -len(".luau")], source=source))
    return result


def main() -> None:
    parts = [
        '<roblox version="4">',
        item("ReplicatedStorage", "ReplicatedStorage", [item("Folder", "Shared", scripts_in(SRC / "shared"))]),
        item("ServerScriptService", "ServerScriptService", [item("Folder", "Server", scripts_in(SRC / "server"))]),
        item(
            "StarterPlayer",
            "StarterPlayer",
            [item("StarterPlayerScripts", "StarterPlayerScripts", scripts_in(SRC / "client"))],
        ),
        "</roblox>",
    ]
    xml = "\n".join(parts) + "\n"
    ET.fromstring(xml)  # проверка, что XML корректный
    OUT.write_text(xml, encoding="utf-8")
    count = xml.count("<Item class=")
    print(f"Готово: {OUT.relative_to(ROOT.parent)} ({count} объектов, {len(xml) // 1024} КБ)")


if __name__ == "__main__":
    main()
