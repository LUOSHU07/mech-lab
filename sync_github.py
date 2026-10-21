#!/usr/bin/env python3
"""力学教学平台 · 双远程同步脚本（CNB 主仓库 + GitHub 镜像）

用法（在任意目录）：
  python sync_github.py status          # 对比本地与 CNB 主仓库差异
  python sync_github.py push -m "说明"  # 推送：CNB（git 直推）+ GitHub（API 镜像，尽力而为）
  python sync_github.py pull --yes      # 拉取 CNB main 覆盖本地（先跑 status 看清差异！）

远程：
  主仓库   https://cnb.cool/mang07/mech-lab  （国内，git push 直推畅通）
  镜像     https://github.com/LUOSHU07/mech-lab （本机 git 端点被干扰，走 api.github.com）

依赖：gh CLI 已登录（GitHub 镜像用）；~/.cnb/token 里有 CNB 访问令牌。
铁律：push 前先过 AGENTS.md 门禁（tsc -b + vite build）；pull 会覆盖/删除本地文件，先 status。
"""
import base64, json, subprocess, urllib.request, os, sys, argparse, hashlib

REPO = "LUOSHU07/mech-lab"                      # GitHub 镜像
CNB_URL = "https://cnb.cool/mang07/mech-lab.git"  # CNB 主仓库
WORK_ROOT = "D:/hermeswork"                     # git 仓库根
PREFIX = "力学教学平台"                          # subtree 前缀
EXPORT_BRANCH = "mech-lab-export"
SRC = os.path.dirname(os.path.abspath(__file__))
GH = "D:/Agent/bin/gh"
SKIP_EXT = (".png", ".tsbuildinfo", ".zip")
SKIP_DIRS = {"node_modules", "dist", "__pycache__"}

# ---------- 通用 ----------

def run(cmd, **kw):
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8",
                       errors="replace", **kw)
    if r.returncode != 0:
        raise RuntimeError(f"命令失败: {' '.join(cmd)}\n{r.stderr.strip()}")
    return r.stdout

def local_files():
    out = {}
    for root, dirs, names in os.walk(SRC):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS and not d.startswith(".")]  # 跳过一切点开头目录（.kc/.git/.vscode…）
        for n in names:
            if n.endswith(SKIP_EXT): continue
            p = os.path.join(root, n)
            out[os.path.relpath(p, SRC).replace("\\", "/")] = p
    return out

def lsha(p):
    """用 git hash-object 计算（按 autocrlf 归一化行尾，与库内 blob 一致；二进制文件不受影响）"""
    return run(["git", "-C", WORK_ROOT, "hash-object", p]).strip()

# ---------- CNB（主仓库，git 直推）----------

def cnb_token():
    tok_path = os.path.expanduser("~/.cnb/token")
    with open(tok_path, encoding="utf-8") as f:
        d = json.load(f)["auths"]["cnb.cool"]
    # 优先用手动配置的 git 令牌（2026-10-22 换发；OAuth access_token 已过期且 API scope 不符）
    return d.get("manual_token") or d["access_token"]

def cnb_refresh_split():
    """把 力学教学平台/ 目录拆成独立历史的 EXPORT_BRANCH（先删旧分支再全量拆，仓库小、速度快）"""
    subprocess.run(["git", "-C", WORK_ROOT, "branch", "-D", EXPORT_BRANCH],
                   capture_output=True)  # 分支可能不存在，忽略
    run(["git", "-C", WORK_ROOT, "-c", "core.quotepath=false", "subtree",
         "split", "-P", PREFIX, "-b", EXPORT_BRANCH], timeout=300)
    return run(["git", "-C", WORK_ROOT, "rev-parse", EXPORT_BRANCH]).strip()

def cnb_push(message):
    sha = cnb_refresh_split()
    tok = cnb_token()
    url = f"https://cnb:{tok}@cnb.cool/mang07/mech-lab.git"
    run(["git", "-C", WORK_ROOT, "push", url, f"{EXPORT_BRANCH}:refs/heads/main"],
        timeout=300)
    print(f"CNB push 完成 → main @ {sha[:8]}（{message}）")
    return True

def cnb_remote_tree():
    """fetch CNB main 并返回 {path: blob_sha}"""
    tok = cnb_token()
    url = f"https://cnb:{tok}@cnb.cool/mang07/mech-lab.git"
    run(["git", "-C", WORK_ROOT, "fetch", "--force", url, "refs/heads/main:refs/cnb-main"],
        timeout=300)
    out = run(["git", "-C", WORK_ROOT, "-c", "core.quotepath=false", "ls-tree", "-r", "refs/cnb-main"])
    tree = {}
    for line in out.splitlines():
        meta, path = line.split("\t", 1)
        _, otype, sha = meta.split()
        if otype == "blob":
            tree[path] = sha
    return tree

def cnb_diff(lf):
    rt = cnb_remote_tree()
    changed = [rel for rel, p in sorted(lf.items()) if rel not in rt or lsha(p) != rt[rel]]
    removed = sorted(set(rt) - set(lf))
    return rt, changed, removed

def cnb_pull(rt, lf):
    for rel, sha in sorted(rt.items()):
        r = subprocess.run(["git", "-C", WORK_ROOT, "cat-file", "blob", sha],
                           capture_output=True)
        if r.returncode != 0:
            raise RuntimeError(f"读取远程文件失败: {rel}")
        dest = os.path.join(SRC, rel.replace("/", os.sep))
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with open(dest, "wb") as f:          # 二进制写入，图片等不损坏
            f.write(r.stdout)
        print("pulled:", rel)
    for rel in sorted(set(lf) - set(rt)):
        os.remove(os.path.join(SRC, rel.replace("/", os.sep)))
        print("deleted:", rel)

# ---------- GitHub（镜像，走 api.github.com）----------

def token():
    t = subprocess.run([GH, "auth", "token"], capture_output=True, text=True).stdout.strip()
    if not t: return None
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

def gh_mirror(changed, message):
    """把变更文件镜像到 GitHub（尽力而为，失败只警告不中断）"""
    tok = token()
    if not tok:
        print("⚠️ gh 未登录，跳过 GitHub 镜像"); return
    try:
        try:
            head = api("GET", f"/repos/{REPO}/commits/main", tok=tok)
            base_tree, parents = head["commit"]["tree"]["sha"], [head["sha"]]
        except Exception:
            base_tree, parents = None, []
        entries = []
        for rel in changed:
            entries.append({"path": rel, "mode": "100644", "type": "blob",
                "sha": api("POST", f"/repos/{REPO}/git/blobs",
                    {"content": base64.b64encode(open(lf_path(rel), "rb").read()).decode(),
                     "encoding": "base64"}, tok=tok)["sha"]})
            print("mirror:", rel)
        body = {"tree": entries}
        if base_tree: body["base_tree"] = base_tree
        tree = api("POST", f"/repos/{REPO}/git/trees", body, tok=tok)
        cb = {"message": f"[mirror] {message}", "tree": tree["sha"]}
        if parents: cb["parents"] = parents
        c = api("POST", f"/repos/{REPO}/git/commits", cb, tok=tok)
        if parents:
            api("PATCH", f"/repos/{REPO}/git/refs/heads/main", {"sha": c["sha"]}, tok=tok)
        else:
            api("POST", f"/repos/{REPO}/git/refs", {"ref": "refs/heads/main", "sha": c["sha"]}, tok=tok)
        print(f"GitHub 镜像完成 @ {c['sha'][:8]}")
    except Exception as e:
        print(f"⚠️ GitHub 镜像失败（不影响 CNB 主仓库）：{e}")

def lf_path(rel):
    return os.path.join(SRC, rel.replace("/", os.sep))

# ---------- main ----------

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["status", "push", "pull"])
    ap.add_argument("-m", "--message", default="sync: 更新")
    ap.add_argument("--yes", action="store_true", help="pull 时确认覆盖/删除本地文件")
    a = ap.parse_args()
    lf = local_files()

    if a.cmd == "status":
        rt, changed, removed = cnb_diff(lf)
        print("== CNB 主仓库对比 ==")
        print("-- 本地有改动/新增（可 push）--")
        for p in changed: print("  M", p)
        print("-- 本地已删除（pull --yes 时会删除本地；push 不会删远程）--")
        for p in removed: print("  D", p)
        if not changed and not removed: print("  （无差异）")
        return

    if a.cmd == "pull":
        rt, changed, removed = cnb_diff(lf)
        if not changed and not removed:
            print("与 CNB main 无差异，无需 pull"); return
        if not a.yes:
            print(f"将覆盖 {len(changed)} 个、删除 {len(removed)} 个本地文件（加 --yes 执行）：")
            for p in changed: print("  U", p)
            for p in removed: print("  D", p)
            return
        cnb_pull(rt, lf)
        print("pull 完成（以 CNB main 为准）")
        return

    # push：CNB 主仓库 → GitHub 镜像
    rt, changed, removed = cnb_diff(lf)
    if not changed:
        print("与 CNB main 无差异，无需 push"); return
    if removed:
        print(f"⚠️ 有 {len(removed)} 个文件本地已删除但远程仍在：{removed}")
        print("   删除远程文件请到 CNB 网页操作，或先 pull --yes 恢复本地再整理")
    print(f"推送 {len(changed)} 个变更文件到 CNB …")
    cnb_push(a.message)
    gh_mirror(changed, a.message)

if __name__ == "__main__":
    main()
