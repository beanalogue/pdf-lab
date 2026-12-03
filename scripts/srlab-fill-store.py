#!/usr/bin/env python3
"""pnpm 가상 저장소(.pnpm)에서 아직 풀리지 않은 패키지를 npm 레지스트리 tarball로 채운다.

워크스페이스 파일시스템이 느려 pnpm의 마지막 추출 단계가 끊긴 상태를 이어받기 위한
보조 스크립트. 이미 내용이 있는 디렉터리는 건너뛰므로 여러 번 실행해도 안전하다.
"""
import os
import subprocess
import sys

import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PN = os.path.join(ROOT, 'node_modules', '.pnpm')
TMP = '/tmp/srlab-pkg'
os.makedirs(TMP, exist_ok=True)


def needs_content(path: str) -> bool:
    nm = os.path.join(path, 'node_modules')
    if not os.path.isdir(nm):
        return True
    for e in os.listdir(nm):
        if e in ('.bin',) or e.startswith('@'):
            if e.startswith('@') and len(os.listdir(os.path.join(nm, e))) > 0:
                # 스코프 패키지: @scope/name 이 실제 폴더면 채워진 것
                for sub in os.listdir(os.path.join(nm, e)):
                    p = os.path.join(nm, e, sub)
                    if os.path.isdir(p) and not os.path.islink(p) and os.listdir(p):
                        return False
            continue
        p = os.path.join(nm, e)
        if os.path.isdir(p) and not os.path.islink(p) and os.listdir(p):
            return False
    return True


def fetch(name: str, version: str) -> str | None:
    if name.startswith(('http://','https://')) or version.startswith('file:'):
        return None
    short = name.split('/')[-1]
    url = f'https://registry.npmjs.org/{name}/-/{short}-{version}.tgz'
    out = os.path.join(TMP, f'{short}-{version}.tgz')
    if os.path.isfile(out) and os.path.getsize(out) > 0:
        return out
    r = subprocess.run(
        ['curl', '-sSfL', '-o', out, url], capture_output=True, text=True
    )
    if r.returncode != 0:
        return None
    return out


def main() -> int:
    lock = yaml.safe_load(open(os.path.join(ROOT, 'pnpm-lock.yaml')))
    pkgs = lock['packages']
    dirs = os.listdir(PN)
    targets, done, skipped = [], 0, 0
    for key in pkgs:
        if '@' not in key:
            continue
        name, _, version = key.rpartition('@')
        if not name:
            continue
        mangled = name.replace('/', '+')
        base = f'{mangled}@{version}'
        for d in dirs:
            if d == base or d.startswith(base + '_'):
                full = os.path.join(PN, d)
                if needs_content(full):
                    targets.append((name, version, d))
                    break
    print(f'targets: {len(targets)}')
    for i, (name, version, d) in enumerate(targets):
        tgz = fetch(name, version)
        if not tgz:
            print(f'skip (no tarball) {name}@{version}')
            skipped += 1
            continue
        dest = os.path.join(PN, d, 'node_modules', name)
        os.makedirs(dest, exist_ok=True)
        r = subprocess.run(
            ['tar', '-xzf', tgz, '-C', dest, '--strip-components=1'],
            capture_output=True,
            text=True,
        )
        if r.returncode != 0:
            print(f'FAIL {name}@{version}: {r.stderr.strip()[:120]}')
            skipped += 1
            continue
        done += 1
        if done % 25 == 0:
            print(f'extracted {done}/{len(targets)}', flush=True)
    print(f'extracted {done}, skipped {skipped}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
