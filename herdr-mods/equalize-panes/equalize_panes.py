#!/usr/bin/env python3
import argparse
import copy
import json
import subprocess
import sys

HC_CONNECT = ["hc", "connect"]
RPC_VERSION = "2.0"
RPC_ID = 1
METHOD_GET = "doc.get"
METHOD_SET = "doc.set"
DOCUMENT = "herdr-app"
KIND_CONFLICT = "conflict"
MACHINE_SEPARATOR = "/"
MAX_ATTEMPTS = 5
SPLIT_TYPES = ("row", "column")
DEFAULT_WEIGHT = 1
WEIGHT_TOLERANCE = 1e-6
EQUALIZED = "equalized"
ALREADY_EVEN = "already_even"
ONE_PANE = "one_pane"


class RpcError(Exception):
    def __init__(self, error):
        super().__init__(error.get("message", "hc request failed"))
        self.kind = (error.get("data") or {}).get("kind")


def call(method, params):
    request = {"jsonrpc": RPC_VERSION, "id": RPC_ID, "method": method, "params": params}
    with subprocess.Popen(
        HC_CONNECT,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        text=True,
    ) as process:
        try:
            process.stdin.write(json.dumps(request) + "\n")
            process.stdin.flush()
            for line in process.stdout:
                reply = json.loads(line)
                if reply.get("id") != RPC_ID:
                    continue
                if "error" in reply:
                    raise RpcError(reply["error"])
                return reply["result"]
        finally:
            process.kill()
    raise RpcError({"message": "hc closed the connection without a reply"})


def children_of(node):
    return node.get("children") or []


def pane_count(node):
    children = children_of(node)
    return sum(map(pane_count, children)) if children else 1


def share(node, axis):
    if node.get("type") != axis:
        return DEFAULT_WEIGHT
    return sum(share(child, axis) for child in children_of(node)) or DEFAULT_WEIGHT


def equalized(node):
    result = copy.deepcopy(node)
    children = [equalized(child) for child in children_of(node)]
    if not children:
        return result
    if node.get("type") in SPLIT_TYPES:
        for child in children:
            child["size"] = {"weight": share(child, node["type"])}
    result["children"] = children
    return result


def fractions(values):
    total = sum(values)
    return [value / total for value in values]


def close(left, right):
    return abs(left - right) <= WEIGHT_TOLERANCE


def is_even(node):
    children = children_of(node)
    if children and node.get("type") in SPLIT_TYPES:
        sizes = [child.get("size") or {"weight": DEFAULT_WEIGHT} for child in children]
        if any("weight" not in size for size in sizes):
            return False
        actual = fractions([size["weight"] for size in sizes])
        wanted = fractions([share(child, node["type"]) for child in children])
        if not all(map(close, actual, wanted)):
            return False
    return all(map(is_even, children))


def find_tab(document, tab_id):
    for space in (document or {}).get("spaces", []):
        for tab in space.get("tabs", []):
            if tab["id"] == tab_id:
                return tab
    raise LookupError(f"tab {tab_id} is not in the layout document")


def equalize_tab(tab_id, machine=None, request=call):
    target = {"name": DOCUMENT}
    if machine:
        target["on"] = machine
        tab_id = tab_id.removeprefix(machine + MACHINE_SEPARATOR)
    for attempt in range(MAX_ATTEMPTS):
        current = request(METHOD_GET, target)
        tab = find_tab(current["value"], tab_id)
        if pane_count(tab["root"]) < 2:
            return ONE_PANE
        if is_even(tab["root"]):
            return ALREADY_EVEN
        tab["root"] = equalized(tab["root"])
        try:
            request(
                METHOD_SET,
                {**target, "value": current["value"], "version": current["version"]},
            )
            return EQUALIZED
        except RpcError as error:
            if error.kind != KIND_CONFLICT or attempt == MAX_ATTEMPTS - 1:
                raise


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("tab")
    parser.add_argument("--machine")
    args = parser.parse_args()
    try:
        print(equalize_tab(args.tab, args.machine))
    except (RpcError, LookupError, OSError, ValueError) as error:
        print(error, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
