#!/usr/bin/env python3
"""node_modules 최상위 링크 채우기 — pnpm이 이미 받아 둔 .pnpm 가상 저장소를 사용한다.

이 워크스페이스 파일시스템은 작은 파일을 만드는 속도가 매우 느려 pnpm의 마지막
링크 단계가 끝나지 않는다. .pnpm/<pkg>@<ver>/node_modules/<pkg> 안에 실제 파일과
패키지별 의존성 심볼릭 링크는 이미 있으므로, 여기서는 최상위 node_modules/<pkg>
심볼릭 링크와 .bin 실행 링크만 만든다.
"""
import json
import os
import re
import sys

import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NM = os.path.join(ROOT, 'node_modules')
PNPM = os.path.join(NM, '.pnpm')


def mangle(name: str) -> str:
    return name.replace('/', '+')


def find_store_dir(name: str, version: str):
    base = f'{mangle(name)}@{version}'
    if os.path.isdir(os.path.join(PNPM, base)):
        return base
    # peer suffix가 붙은 디렉터리
    for entry in os.listdir(PNPM):
        if entry.startswith(base + '_'):
            return entry
    return None


def main() -> int:
    lock = yaml.safe_load(open(os.path.join(ROOT, 'pnpm-lock.yaml')))
    importer = lock['importers']['.']
    linked, missing = 0, []
    for section in ('dependencies', 'devDependencies', 'optionalDependencies'):
        for name, spec in (importer.get(section) or {}).items():
            version = str(spec.get('version', '')).split('(')[0]
            store = find_store_dir(name, version)
            if not store:
                missing.append(f'{name}@{version}')
                continue
            link = os.path.join(NM, name)
            abs_target = os.path.join(PNPM, store, 'node_modules', name)
            target = os.path.relpath(abs_target, os.path.dirname(link))
            os.makedirs(os.path.dirname(link), exist_ok=True)
            if os.path.islink(link) or os.path.exists(link):
                try:
                    os.remove(link)
                except IsADirectoryError:
                    pass
            try:
                os.symlink(target, link)
                linked += 1
            except FileExistsError:
                pass

    # .bin 링크
    bin_dir = os.path.join(NM, '.bin')
    os.makedirs(bin_dir, exist_ok=True)
    for name in list((importer.get('dependencies') or {})) + list(
        (importer.get('devDependencies') or {})
    ):
        pkg_json = os.path.join(NM, name, 'package.json')
        if not os.path.isfile(pkg_json):
            continue
        try:
            data = json.load(open(pkg_json))
        except Exception:
            continue
        bins = data.get('bin')
        if not bins:
            continue
        if isinstance(bins, str):
            bins = {name.split('/')[-1]: bins}
        for bin_name, rel in bins.items():
            src = os.path.join('..', name, rel)
            dst = os.path.join(bin_dir, bin_name)
            if os.path.lexists(dst):
                continue
            os.symlink(src, dst)
            os.chmod(os.path.join(NM, name, rel), 0o755)

    print(f'linked {linked} packages; missing {len(missing)}')
    if missing:
        print('missing:', ', '.join(missing[:20]))
    return 0


if __name__ == '__main__':
    sys.exit(main())
