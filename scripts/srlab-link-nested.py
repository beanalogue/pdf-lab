#!/usr/bin/env python3
"""pnpm이 중간에 끊겨 비어 있는 패키지별 의존성 심볼릭 링크를 채운다.

1) 각 .pnpm/<pkg> 디렉터리의 node_modules 안에, 그 패키지의 package.json이 요구하는
   의존성 이름마다 가장 잘 맞는 버전의 패키지를 가리키는 링크를 만든다.
2) 안전망으로 .pnpm/node_modules(숨김 호이스팅 디렉터리)에 전체 패키지 링크를 만든다.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NM = os.path.join(ROOT, 'node_modules')
PN = os.path.join(NM, '.pnpm')


def parse_dir(d):
    """'@scope+name@1.2.3_peer...' -> ('@scope/name', '1.2.3')"""
    head = d.split('_')[0] if '_' in d else d
    # @scope+name@ver 또는 name@ver — 마지막 '@' 앞이 이름
    idx = head.rfind('@')
    name = head[:idx].replace('+', '/')
    ver = head[idx + 1 :]
    return name, ver


def vkey(v):
    parts = re.split(r'[.\-+]', v)
    out = []
    for p in parts:
        out.append((0, int(p)) if p.isdigit() else (1, p))
    return out


def satisfies(ver, rng):
    rng = rng.strip()
    if rng in ('*', '', 'latest'):
        return True
    if rng.startswith(('>=', '<', '>', '<=', '^', '~')):
        op = re.match(r'(>=|<=|>|<|\^|~)\s*(.+)', rng)
        if not op:
            return True
        o, base = op.group(1), op.group(2)
        b = base.split('-')[0]
        if o in ('^', '~'):
            vp, bp = ver.split('.'), b.split('.')
            if vp[0] != bp[0]:
                return False
            if o == '~':
                return vp[1] == bp[1] if len(bp) > 1 else True
            return True
        try:
            from itertools import zip_longest
            a = [int(x) if x.isdigit() else 0 for x in ver.split('.')]
            c = [int(x) if x.isdigit() else 0 for x in b.split('.')]
            cmp_ = (a > c) - (a < c)
        except Exception:
            return True
        return {'>=': cmp_ >= 0, '>': cmp_ > 0, '<=': cmp_ <= 0, '<': cmp_ < 0}.get(o, True)
    # exact
    return ver == rng.split('-')[0]


def main() -> int:
    dirs = [d for d in os.listdir(PN) if os.path.isdir(os.path.join(PN, d))]
    index = {}
    for d in dirs:
        nm = os.path.join(PN, d, 'node_modules')
        if not os.path.isdir(nm):
            continue
        for e in os.listdir(nm):
            p = os.path.join(nm, e)
            if e == '.bin':
                continue
            if os.path.islink(p):
                continue
            if e.startswith('@'):
                for sub in os.listdir(p):
                    q = os.path.join(p, sub)
                    if os.path.isdir(q) and not os.path.islink(q):
                        index.setdefault(f'{e}/{sub}', []).append((d, q))
            elif os.path.isdir(p) and not os.path.isdir(os.path.join(PN, e)):
                index.setdefault(e, []).append((d, p))

    linked = 0
    scanned = 0
    for d in dirs:
        nm = os.path.join(PN, d, 'node_modules')
        if not os.path.isdir(nm):
            continue
        name, _ = parse_dir(d)
        pj = os.path.join(nm, name, 'package.json')
        if not os.path.isfile(pj):
            continue
        scanned += 1
        try:
            data = json.load(open(pj))
        except Exception:
            continue
        wanted = {}
        for key in ('dependencies', 'optionalDependencies', 'peerDependencies'):
            for dep, rng in (data.get(key) or {}).items():
                if key == 'peerDependencies' and dep in (data.get('peerDependenciesMeta') or {}):
                    if not (data['peerDependenciesMeta'][dep] or {}).get('optional'):
                        pass
                wanted.setdefault(dep, rng)
        for dep, rng in wanted.items():
            target = os.path.join(nm, dep)
            if os.path.lexists(target):
                continue
            cands = index.get(dep)
            if not cands:
                continue
            good = [c for c in cands if satisfies(parse_dir(c[0])[1], str(rng))]
            pick = (good or cands)[0]
            os.makedirs(os.path.dirname(target), exist_ok=True)
            try:
                os.symlink(os.path.relpath(pick[1], os.path.dirname(target)), target)
                linked += 1
            except FileExistsError:
                pass

    # hoisted fallback
    hoist = os.path.join(PN, 'node_modules')
    os.makedirs(hoist, exist_ok=True)
    for name, cands in index.items():
        target = os.path.join(hoist, name)
        if os.path.lexists(target):
            continue
        pick = cands[0]
        os.makedirs(os.path.dirname(target), exist_ok=True)
        try:
            os.symlink(os.path.relpath(pick[1], os.path.dirname(target)), target)
        except FileExistsError:
            pass

    print(f'packages scanned {scanned}, nested links added {linked}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
