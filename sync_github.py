#!/usr/bin/env python3
"""力学教学平台 · GitHub 同步脚本（绕过 git 端点干扰，走 api.github.com）

用法（在任意目录）：
  python sync_github.py status          # 对比本地与远程差异
  python sync_github.py push -m "说明"  # 推送变更文件为一个提交
  python sync_github.py pull --yes      # 拉取远程全部文件覆盖本地（先跑 status 看清差异！）

依赖：本机 gh CLI 已登录（D:/Agent/bin/gh），仓库 LUOSHU07/mech-lab（私有）。
铁律：push 前先过 AGENTS.md 门禁（tsc -b + vite build）；pull 会覆盖本地文件，先 status。
"""
import base64, json, subprocess, urllib.request, os, sys, argparse

REPO = "LUOSHU07/mech-lab"
SRC = os.path.dirname(os.path.abspath(__file__))
GH = "D:/Agent/bin/gh"
SKIP_EXT = (".png", ".tsbuildinfo", ".zip")
SKIP_DIRS = {"node_modules", "dist", "__pycache__"}

def token():
    t = subprocess.run([GH, "auth", "token"], capture_output=True, text=True).stdout.strip()
    if not t: sys.exit("gh 未登录")
    return t

def api(method, path, body=None, tok=None, ok=(200, 201)):
    req = urllib.request.Request(f"https://api.github.com{path}", method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"Authorization": f"Bearer {tok}", "Accept": "application/vnd.github+json",
                 "Content-Type": "application/json", "User-Agent": "mech-lab-sync"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        if e.code in ok: return {}
        raise

def local_files():
    out = {}
    for root, dirs, names in os.walk(SRC):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS and not d.startswith(".git")]
        for n in names:
            if n.endswith(SKIP_EXT): continue
            p = os.path.join(root, n)
            out[os.path.relpath(p, SRC).replace("\\", "/")] = p
    return out

def remote_tree(tok):
    head = api("GET", f"/repos/{REPO}/commits/main", tok=tok)
    tree_sha = head["commit"]["tree"]["sha"]
    tree = api("GET", f"/repos/{REPO}/git/trees/{tree_sha}?recursive=1", tok=tok)
    return head, {t["path"]: t["sha"] for t in tree["tree"] if t["type"] == "blob"}

def blob_sha(tok, path):
    return api("POST", f"/repos/{REPO}/git/blobs",
               {"content": base64.b64encode(open(path, "rb").read()).decode(),
                "encoding": "base64"}, tok=tok)["sha"]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["status", "push", "pull"])
    ap.add_argument("-m", "--message", default="sync: 更新")
    ap.add_argument("--yes", action="store_true", help="pull 时确认覆盖本地")
    a = ap.parse_args()
    tok = token()
    lf = local_files()

    if a.cmd == "pull":
        _, rt = remote_tree(tok)
        if not a.yes:
            print("以下远程文件将覆盖本地（加 --yes 执行）：")
            for p in sorted(rt): print("  ", p)
            print(f"共 {len(rt)} 个；本地独有 {len(set(lf) - set(rt))} 个不会被删除")
            return
        for rel, sha in sorted(rt.items()):
            data = api("GET", f"/repos/{REPO}/git/blobs/{sha}", tok=tok)
            dest = os.path.join(SRC, rel.replace("/", os.sep))
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            with open(dest, "wb") as f:
                f.write(base64.b64decode(data["content"]))
            print("pulled:", rel)
        print("pull 完成")
        return

    _, rt = remote_tree(tok)
    import hashlib
    def lsha(p):
        return hashlib.sha1(f"blob {os.path.getsize(p)}\0".encode() + open(p, "rb").read()).hexdigest()
    changed = [rel for rel, p in lf.items() if rel not in rt or lsha(p) != rt[rel]]
    removed = sorted(set(rt) - set(lf))
    if a.cmd == "status":
        print("== 本地有改动/新增（可 push）==")
        for p in sorted(changed): print("  M", p)
        print("== 本地已删除（push 时会从远程移除）==")
        for p in removed: print("  D", p)
        if not changed and not removed: print("  （无差异）")
        return

    # push
    if not changed and not removed:
        print("无差异，无需 push"); return
    if removed:
        sys.exit("存在本地删除的文件：请先在 GitHub 网页确认或用 api 处理（脚本不做删除以防误删）")
    # HEAD
    try:
        head = api("GET", f"/repos/{REPO}/commits/main", tok=tok)
        base_tree, parents = head["commit"]["tree"]["sha"], [head["sha"]]
    except Exception:
        base_tree, parents = None, []
    entries = []
    for rel in changed:
        entries.append({"path": rel, "mode": "100644", "type": "blob", "sha": blob_sha(tok, lf[rel])})
        print("staged:", rel)
    body = {"tree": entries}
    if base_tree: body["base_tree"] = base_tree
    tree = api("POST", f"/repos/{REPO}/git/trees", body, tok=tok)
    cb = {"message": a.message, "tree": tree["sha"]}
    if parents: cb["parents"] = parents
    c = api("POST", f"/repos/{REPO}/git/commits", cb, tok=tok)
    if parents:
        api("PATCH", f"/repos/{REPO}/git/refs/heads/main", {"sha": c["sha"]}, tok=tok)
    else:
        api("POST", f"/repos/{REPO}/git/refs", {"ref": "refs/heads/main", "sha": c["sha"]}, tok=tok)
    print(f"push 完成：{len(changed)} 文件 → main @ {c['sha'][:8]}")

if __name__ == "__main__":
    main()
