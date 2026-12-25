#!/usr/bin/env python3
"""Turns recordings of real people (CMU motion capture, BVH files) into js/clips.js.

    python3 tools/mocap.py <folder with 006/, 102/ and so on> js/clips.js

Every frame of a recording becomes the same 50 numbers a pose has in js/anim.js, seen from the player's own spot on the floor:
hips: y hx hz | pitch roll yaw | back: pitch roll yaw | head: pitch yaw roll | hand: place, elbow, palm, fingers | foot: place, pitch, turn, knee
X points to his left, Y up, Z ahead. The recordings are free to use: mocap.cs.cmu.edu, created with funding from NSF EIA-0196217."""
import sys, re, os, json, base64
import numpy as np
from scipy.signal import butter, filtfilt

FPS = 120.
# our man, one metre-ish tall in units of himself (body.js)
HIP, LEG, ANK, LX, SX, SHY, UA, FA, PALM = 1.06, .95, .085, .099, .206, .212, .318 * 1.065, .277 * 1.065, .088


def load(path):
    """-> joint names, places (frames, joints, 3) and turns (frames, joints, 3, 3)"""
    txt = open(path).read(); head, mot = txt.split('MOTION'); names, par, off, stack, end = [], [], [], [], 0
    for ln in head.split('\n'):
        w = ln.split()
        if not w: continue
        if w[0] in ('ROOT', 'JOINT'): names.append(w[1]); par.append(stack[-1] if stack else -1); off.append(None); cur = len(names) - 1; end = 0
        elif w[0] == 'End': names.append(names[-1] + 'End'); par.append(stack[-1]); off.append(None); cur = len(names) - 1; end = 1
        elif w[0] == '{': stack.append(cur)
        elif w[0] == '}': stack.pop()
        elif w[0] == 'OFFSET': off[cur] = [float(v) for v in w[1:4]]
    L = mot.strip().split('\n'); D = np.array([l.split() for l in L[2:] if l.strip()], float)[1:]          # the first frame is a T
    n = len(D); P = np.zeros((n, len(names), 3)); R = np.zeros((n, len(names), 3, 3)); k = 3

    def rot(a, ax):
        a = np.radians(a); c, s = np.cos(a), np.sin(a); M = np.zeros((n, 3, 3)); i, j = [(1, 2), (2, 0), (0, 1)][ax]
        M[:, ax, ax] = 1; M[:, i, i] = c; M[:, j, j] = c; M[:, i, j] = -s; M[:, j, i] = s; return M
    for j, nm in enumerate(names):
        o = np.array(off[j]); p = par[j]
        if nm.endswith('End'): P[:, j] = P[:, p] + np.einsum('nij,j->ni', R[:, p], o); R[:, j] = R[:, p]; continue
        q = rot(D[:, k], 2) @ rot(D[:, k + 1], 1) @ rot(D[:, k + 2], 0); k += 3
        if p < 0: P[:, j] = D[:, :3]; R[:, j] = q
        else: P[:, j] = P[:, p] + np.einsum('nij,j->ni', R[:, p], o); R[:, j] = R[:, p] @ q
    return {n: i for i, n in enumerate(names)}, P, R


def low(x, hz, order=2):
    b, a = butter(order, hz / (FPS / 2)); return filtfilt(b, a, x, axis=0, padlen=min(len(x) - 2, 60))
def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-6)
def yxz(M):
    """turn = Ry(y) Rx(x) Rz(z)"""
    return np.arcsin(np.clip(-M[..., 1, 2], -1, 1)), np.arctan2(M[..., 1, 0], M[..., 1, 1]), np.arctan2(M[..., 0, 2], M[..., 2, 2])
def RY(a): c, s, o, i = np.cos(a), np.sin(a), 0 * a, 0 * a + 1; return np.stack([np.stack([c, o, s], -1), np.stack([o, i, o], -1), np.stack([-s, o, c], -1)], -2)


class Take:
    """one recording, seen from a spot on the floor that follows him"""
    def __init__(s, path, a=0, b=None, face=1.2, track=1.0, line=None):
        J, P, R = load(path); a0, b0 = a, b; a = int(round(a * FPS)); b = len(P) if b is None else int(round(b * FPS))
        leg = sum(np.linalg.norm(P[0, J[x]] - P[0, J[y]]) for x, y in [('LeftUpLeg', 'LeftLeg'), ('LeftLeg', 'LeftFoot')]); K = LEG / leg
        ankles = np.minimum(P[:, J['LeftFoot'], 1], P[:, J['RightFoot'], 1]); floor = np.percentile(ankles, 8)       # his ankle when the shoe is flat
        P = P * K; floor *= K; P = low(P, 14); s.K = K
        lf, rf = J['LeftFoot'], J['RightFoot']; mid = (P[:, J['LeftUpLeg']] + P[:, J['RightUpLeg']]) / 2
        hips = R[:, J['Hips']]; chest = R[:, J['Spine1']]; head = R[:, J['Head']]
        # which way he's going to be facing, and where he stands
        fw = hips[:, :, 2] + chest[:, :, 2]; yaw = np.unwrap(np.arctan2(fw[:, 0], fw[:, 2]))
        raw = yaw; yaw = low(yaw, face); pos = np.stack([low(mid[:, 0], track), low(mid[:, 2], track)], -1)
        if line:                                                                   # a stretch where he goes straight at one speed: the spot moves like that too
            i, j = int(round(a0 * FPS)), int(round(b0 * FPS)); g = (mid[j] - mid[i])[[0, 2]] / (j - i); k = np.arange(len(P)) - i
            c = (mid[i:j].mean(0)[[0, 2]] - g * (j - i - 1) / 2) if line != 'still' else mid[i:j].mean(0)[[0, 2]]; pos = c + g * k[:, None] * (line != 'still')
            yaw = np.full(len(P), np.arctan2(*g) if line == 'ahead' else raw[i:j].mean())
        s.yaw, s.pos = yaw, pos; I = RY(-yaw); rel = lambda p: np.einsum('nij,nj->ni', I, p - np.stack([pos[:, 0], 0 * yaw, pos[:, 1]], -1)); d = lambda v: np.einsum('nij,nj->ni', I, v)
        vel = np.gradient(pos, axis=0) * FPS; s.vel = np.einsum('nij,nj->ni', I, np.stack([vel[:, 0], 0 * yaw, vel[:, 1]], -1))[:, [0, 2]]
        n = len(P); T = np.zeros((n, 50)); m = rel(mid)
        T[:, 0] = m[:, 1] - floor + ANK - (LEG + ANK); T[:, 1] = m[:, 0]; T[:, 2] = m[:, 2]
        Rh = I @ hips; Rc = I @ chest; T[:, 3], T[:, 4], T[:, 5] = yxz(Rh); T[:, 6], T[:, 7], T[:, 8] = yxz(np.swapaxes(Rh, 1, 2) @ Rc); T[:, 9], T[:, 11], T[:, 10] = yxz(np.swapaxes(chest, 1, 2) @ head)
        C = np.swapaxes(chest, 1, 2); inC = lambda v: np.einsum('nij,nj->ni', C, v)
        for O, S, sg in [(12, 'Left', 1), (24, 'Right', -1)]:
            A, E, H, X = (P[:, J[S + k]] for k in ('Arm', 'ForeArm', 'Hand', 'HandIndex1')); la = np.linalg.norm(E - A, axis=1).mean() + np.linalg.norm(H - E, axis=1).mean()
            arm = inC(H - A) * (UA + FA) / la; fd = unit(low(inC(R[:, J[S + 'Hand']] @ np.array([sg, 0, 0.])), 9)); pn = unit(low(inC(R[:, J[S + 'Hand']] @ np.array([0, -1, 0.])), 9))
            h = unit(H - A); pole = (E - A) - h * np.sum((E - A) * h, 1)[:, None]; bend = np.linalg.norm(pole, axis=1, keepdims=True); pole = unit(low(inC(pole) + np.array([sg * .012, -.01, -.012]), 8))
            T[:, O:O + 3] = arm + np.array([sg * SX, SHY, 0]) + fd * PALM; T[:, O + 3:O + 6] = pole; T[:, O + 6:O + 9] = pn; T[:, O + 9:O + 12] = fd
        s.foot = []
        for O, S, sg in [(36, 'Left', 1), (43, 'Right', -1)]:
            hp, kn, ft, toe = (P[:, J[S + k]] for k in ('UpLeg', 'Leg', 'Foot', 'ToeBase')); f = rel(ft); f[:, 0] += sg * (LX - abs(J and np.mean(np.einsum('nij,nj->ni', np.swapaxes(hips, 1, 2), hp - mid)[:, 0])))
            td = d(unit(toe - ft)); flat = np.percentile(td[:, 1][ft[:, 1] < floor + .012], 50) if (ft[:, 1] < floor + .012).sum() > 5 else -.24
            pit = -(np.arcsin(np.clip(td[:, 1], -1, 1)) - np.arcsin(flat)); hor = np.hypot(td[:, 0], td[:, 2]); tn = np.unwrap(np.arctan2(td[:, 0], td[:, 2])); w = np.clip((hor - .25) / .3, 0, 1); tn = sg * .12 + (np.arctan2(np.sin(tn), np.cos(tn)) - sg * .12) * w
            n3 = d(unit(ft - hp)); kp = d((kn - hp) - unit(ft - hp) * np.sum((kn - hp) * unit(ft - hp), 1)[:, None]); kp = kp - n3 * (kp[:, 1] / np.minimum(n3[:, 1], -.12))[:, None]             # which way the knee points, laid flat
            kp = kp + np.array([sg * .004, 0, .02]); w = np.clip((f[:, 1] - floor - .22) / .15, 0, 1); lim = (3 - 2.6 * w) * np.maximum(np.abs(kp[:, 2]), .02); kp[:, 0] = np.clip(kp[:, 0], -lim, lim); kp = unit(kp)               # with the heel up behind him it can only point ahead
            T[:, O], T[:, O + 2] = f[:, 0], f[:, 2]; T[:, O + 1] = f[:, 1] - floor + ANK - ANK * np.cos(pit) - np.maximum(0, np.sin(pit)) * .10; T[:, O + 3], T[:, O + 4], T[:, O + 5], T[:, O + 6] = pit, tn, kp[:, 0], kp[:, 2]
            s.foot.append(ft)
        s.T = T[a:b]; s.a = a; s.P = P[a:b]; s.J = J; s.yaw, s.pos, s.vel = yaw[a:b], pos[a:b], s.vel[a:b]; s.floor = floor; s.foot = [f[a:b] for f in s.foot]; s.n = b - a
        s.ball = None

    def grip(s):
        """when each shoe is on the floor and staying there"""
        out = []
        for f in s.foot:
            v = np.linalg.norm(np.gradient(f, axis=0) * FPS, axis=1); c = (v < max(1., .28 * np.hypot(*s.vel.T).max())) & (f[:, 1] - s.floor < .13); out.append(low(c.astype(float), 12).clip(0, 1) if len(c) > 12 else c.astype(float))
        return np.stack(out, 1)


FLIP = np.ones(52); FLIP[[1, 4, 5, 7, 8, 10, 11]] = -1
def mirror(T):
    o = T * FLIP; L, R = T[:, 12:24].copy(), T[:, 24:36].copy(); s = np.array([-1, 1, 1] * 4); o[:, 12:24], o[:, 24:36] = R * s, L * s
    l, r = T[:, 36:43].copy(), T[:, 43:50].copy(); s = np.array([-1, 1, 1, 1, -1, -1, 1]); o[:, 36:43], o[:, 43:50] = r * s, l * s; o[:, 50], o[:, 51] = T[:, 51], T[:, 50]; return o
def at(T, u):
    """T at fractional frames u"""
    u = np.clip(u, 0, len(T) - 1); i = np.minimum(u.astype(int), len(T) - 2); f = (u - i)[:, None]; return T[i] * (1 - f) + T[i + 1] * f


# strides: recording, one strike to the next of the same foot, when the other one lands, and which foot that first one is
CYC = {
    'walk': ('035/35_01', 1.21, 2.33, 1.75, 'L', 'ahead'), 'jog': ('016/16_36', .72, 1.48, 1.09, 'L', 'ahead'), 'run': ('009/09_01', .34, 1.10, .71, 'R', 'ahead'), 'fast': ('102/102_10', .12, .77, .42, 'L', 'ahead'),
    'dwalk': ('006/06_04', 1.27, 2.32, 1.82, 'R', 'ahead'), 'djog': ('102/102_02', .35, .97, .68, 'L', 'ahead'), 'dfast': ('102/102_07', .17, .82, .48, 'L', 'ahead'),
    'back': ('006/06_07', 3.45, 4.41, 3.92, 'L', 'body'), 'side': ('006/06_09', 1.37, 2.00, None, 'L', 'body'), 'slide': ('102/102_27', .83, 1.30, None, 'R*', 'body'),
}
# standing: recording, from, to, there and back again or once round, and whether his feet stay put
STAND = {
    'idle': ('077/77_02', 1.0, 5.0, 'pong', 16), 'guard': ('102/102_24', 1.85, 2.65, 'pong', 24), 'drib': ('006/06_12', 5.17, 5.92, 'loop', 28), 'low': ('006/06_13', 15.47, 16.00, 'loop', 28),
}
# once through: recording, from, to, how the spot he stands on follows him, turned over or not
ONCE = {
    'cross': ('102/102_18', .36, 1.16, 1.0, 0, 'fix'), 'dip': ('102/102_16', .28, 1.10, 1.0, 1, 'fix'), 'spin': ('102/102_15', .10, 1.05, 1.0, 0, 'turn'), 'legs': ('006/06_13', 8.55, 9.45, 1.0, 0, 'turn'),
    'drive': ('102/102_30', .22, 1.00, 1.0, 0, 'fix'), 'jumper': ('124/124_05', 2.78, 4.20, .8, 0, 'air'),
}

def build(D):
    out = {}
    for nm, (f, a, b, m, foot, line) in CYC.items():
        t = Take(f'{D}/{f}.bvh', a, b, line=line); full = Take(f'{D}/{f}.bvh'); g = full.grip()[t.a:t.a + t.n]; T = np.hstack([t.T, g]); n = len(T)
        nxt = Take(f'{D}/{f}.bvh', a, min(b + 1 / FPS, full.n / FPS), line=line); d = T[-1] - T[0]; d[50:] = 0; T = T - (np.arange(n) / (n - 1) - .5)[:, None] * d                  # the end meets the beginning
        v = t.vel; S = np.hypot(*(t.pos[-1] - t.pos[0])) * n / (n - 1); way = np.arctan2(t.vel[n // 2, 0], t.vel[n // 2, 1])
        if foot == 'R*': T = mirror(T); way = -way
        T = np.vstack([T, T[:1]]); K = 32; p = np.arange(K) / K; h = .5 if m is None else (m - a) / (b - a); u = p * n if m is None else np.where(p < .5, p / .5 * h, h + (p - .5) / .5 * (1 - h)) * n
        T = at(T, u)
        if foot == 'R': T = np.roll(T, K // 2, 0)
        out[nm] = dict(T=T, loop=1, dur=(b - a), S=float(S), way=float(way))
    for nm, (f, a, b, how, fps) in STAND.items():
        t = Take(f'{D}/{f}.bvh', a, b, line='still'); T = np.hstack([t.T, np.ones((t.n, 2))]); n = len(T)
        if how == 'loop': d = T[-1] - T[0]; T = T - (np.arange(n) / (n - 1) - .5)[:, None] * d; T = np.vstack([T, T[:1]]); K = int((b - a) * fps); T = at(T, np.arange(K) / K * n); dur = b - a
        else: K = int((b - a) * fps); q = np.arange(2 * K) / K; q = np.where(q < 1, q, 2 - q); q = q * q * (3 - 2 * q); T = at(T, q * (n - 1)); dur = 2 * (b - a)
        ft = T[:, 36:50].mean(0); ft[[1, 3, 8, 10]] = 0; T[:, 36:50] = ft; T[:, 5] -= T[:, 5].mean()
        out[nm] = dict(T=T, loop=1, dur=dur, S=0, way=0)
    for nm, (f, a, b, tr, flip, face) in ONCE.items():
        t = Take(f'{D}/{f}.bvh', a, b, face=1.2 if face == 'fix' else 2.5, track=tr); g = Take(f'{D}/{f}.bvh').grip()[t.a:t.a + t.n]
        T = np.hstack([t.T, g]); turn = t.yaw - t.yaw[0]
        if face == 'fix':                                                          # he keeps facing one way: turn the feet and hips by what the smoothed frame turned
            q = t.yaw - t.yaw[:max(6, t.n // 5)].mean(); c, s = np.cos(q), np.sin(q)
            for x, z in [(1, 2), (36, 38), (43, 45), (41, 42), (48, 49)]: X, Z = T[:, x].copy(), T[:, z].copy(); T[:, x], T[:, z] = c * X + s * Z, -s * X + c * Z
            T[:, 5] += q; T[:, 40] += q; T[:, 47] += q
        if face == 'air': up = np.minimum(T[:, 37], T[:, 44]).clip(0); up[up < .03] = 0; up = low(up, 10).clip(0); T[:, [0, 37, 44]] -= up[:, None]; print('off the floor from %.3f to %.3f' % tuple(np.where(up > .02)[0][[0, -1]] / FPS))   # the game decides how high he gets
        if flip: T = mirror(T); turn = -turn
        K = int(round((b - a) * 36)) + 1; u = np.linspace(0, t.n - 1, K); out[nm] = dict(T=at(T, u), loop=0, dur=b - a, S=0, way=0, turn=np.interp(u, np.arange(t.n), turn))
    return out

def write(out, path):
    L = []
    for nm, c in out.items():
        q = np.clip(np.round(c['T'] * 8000), -32767, 32767).astype('<i2'); o = dict(n=len(q), dur=round(c['dur'], 4), loop=c['loop'], S=round(c['S'], 3), way=round(c['way'], 3))
        if nm == 'spin': o['turn'] = [round(float(v), 2) for v in c['turn']]
        o['d'] = base64.b64encode(q.tobytes()).decode(); L.append(f"  {nm}: {json.dumps(o, separators=(',', ':'))}")
    open(path, 'w').write("/* How real people move. Made by tools/mocap.py from the CMU motion capture recordings (mocap.cs.cmu.edu, free to use; created with funding from NSF EIA-0196217). Don't edit by hand.\n   n: how many poses, dur: seconds, S: how far one stride goes, way: which way he's going, d: the poses, 52 numbers each (the last two: is that shoe on the floor) */\nwindow.BP.CLIPS = {\n" + ',\n'.join(L) + '\n};\n')

if __name__ == '__main__':
    o = build(sys.argv[1]); write(o, sys.argv[2]); print({k: (len(v['T']), round(v['S'], 2), round(v['way'], 2)) for k, v in o.items()}, os.path.getsize(sys.argv[2]))
