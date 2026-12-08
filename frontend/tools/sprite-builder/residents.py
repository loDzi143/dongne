"""The ten background residents of Dotori-dong and the animation frames each one needs.

Each entry is an everyday Seoul neighbour; the game decides where they go (see the NPC
definitions in src/features/game/world/ambient/npcs). Names are sprite ids, not characters
with stories — that comes later, when some of them become interactive.
"""

from __future__ import annotations

from typing import Dict, List, Tuple

from PIL import Image

from common import h
from people import DIRS, Look, brew, broom, compose, desk, scan, sitting, with_phone

RESIDENTS: Dict[str, Look] = {
    # 대학생: black hair, navy hoodie, jeans, a mustard backpack
    'student': Look(
        hair_style='short', hair=(h('#3a3442'), h('#26212e')),
        top=(h('#3f5288'), h('#2f3f6c')), bottom=(h('#6a8cc0'), h('#5274a8')),
        shoes=(h('#f2f0f4'), h('#b9b6c6')),
        carry=('backpack',), carry_colors={'c': (h('#e0aa3e'), h('#b98628'))},
    ),
    # 직장인: long dark-brown hair, beige trench coat, black slacks, an iced americano
    'office-worker': Look(
        hair_style='long', hair=(h('#5a3a2e'), h('#3f281f')),
        top=(h('#dcc493'), h('#bfa676')), bottom=(h('#3d3a48'), h('#2c2a36')),
        shoes=(h('#2c2a36'), h('#1f1d27')), outfit=('coat',),
        carry=('shoulder-bag', 'cup'),
        carry_colors={'c': (h('#8a5a3c'), h('#6c4430'))},
    ),
    # 편의점 손님: grey beanie, black puffer, grey trackpants, a 7-Eleven bag
    'store-regular': Look(
        hair_style='short', hair=(h('#3a3442'), h('#26212e')), hat='beanie',
        hat_colors=(h('#9aa0b4'), h('#7d8398')),
        top=(h('#3b3a48'), h('#2b2a36')), bottom=(h('#a7a9b8'), h('#8a8c9e')),
        shoes=(h('#f2f0f4'), h('#b9b6c6')),
        carry=('plastic-bag',),
    ),
    # 아주머니: tight perm, purple padded vest over a pink top, flowered trousers, a red tote
    'ajumma': Look(
        hair_style='perm', hair=(h('#5a3a34'), h('#3e2723')),
        skin=(h('#fcc9a0'), h('#e6a983')),
        top=(h('#f29bb0'), h('#d47b93')), bottom=(h('#4e4a70'), h('#3c3858')),
        shoes=(h('#8a5a3c'), h('#6c4430')), outfit=('vest', 'dots'),
        outfit_colors={'vest': (h('#8a64c8'), h('#6c4ca6')), 'pattern': (h('#f6d0dc'), h('#f6d0dc'))},
        carry=('shoulder-bag',), carry_colors={'c': (h('#d0483f'), h('#a83430'))},
    ),
    # 고등학생: ponytail, navy school blazer with collar and tie, grey plaid skirt, pink backpack
    'schoolgirl': Look(
        hair_style='bob', hair=(h('#2f2a38'), h('#1f1b27')), extras=('ponytail',),
        hat_colors=(h('#f06a8a'), h('#c84a6a')),
        top=(h('#2f3b66'), h('#222c50')), bottom=(h('#7d8094'), h('#666a80')),
        shoes=(h('#2c2a36'), h('#1f1d27')), outfit=('collar', 'skirt', 'plaid'),
        outfit_colors={'skirt': (h('#7d8094'), h('#5d6078')), 'pattern': (h('#9a9db2'), h('#9a9db2'))},
        legs=(h('#2f3b66'), h('#222c50')),
        carry=('backpack',), carry_colors={'c': (h('#f39ab4'), h('#d27891'))},
    ),
    # 할아버지: bald with grey sides, glasses, beige jacket, brown trousers; reads on the bench
    'grandpa': Look(
        hair_style='short', hair=(h('#d8d6e0'), h('#aaa8bb')), extras=('bald', 'glasses'),
        skin=(h('#f6c29a'), h('#dca47e')),
        top=(h('#b9a27a'), h('#9c865f')), bottom=(h('#6e5444'), h('#574034')),
        shoes=(h('#3d2f2a'), h('#2a201c')),
        carry=('cane',), carry_colors={'c': (h('#8a5a3c'), h('#6c4430'))},
    ),
    # 조깅: dyed brown hair, white headphones, white tee, black joggers, neon running shoes
    'jogger': Look(
        hair_style='short', hair=(h('#a8693f'), h('#84502f')), extras=('headphones',),
        skin=(h('#f3c094'), h('#d9a077')),
        hat_colors=(h('#f4f2f6'), h('#c9c4d8')),
        top=(h('#f4f2f6'), h('#cfcbdb')), bottom=(h('#34323e'), h('#24222c')),
        shoes=(h('#b8f04a'), h('#86c22e')),
    ),
    # 엄마: bob, mint cardigan, long cream skirt, a canvas tote
    'mom': Look(
        hair_style='bob', hair=(h('#4a3330'), h('#33221f')),
        top=(h('#8fd6c2'), h('#6cb8a4')), bottom=(h('#efe6d2'), h('#d4c8ae')),
        shoes=(h('#f2f0f4'), h('#b9b6c6')), outfit=('skirt',),
        outfit_colors={'skirt': (h('#efe6d2'), h('#d4c8ae'))},
        legs=(h('#efe6d2'), h('#d4c8ae')),
        carry=('shoulder-bag',), carry_colors={'c': (h('#e9dcc0'), h('#cbbd9e'))},
    ),
    # 여행객: red cap, sky-blue windbreaker, khaki trousers, a big green backpack
    'tourist': Look(
        hair_style='short', hair=(h('#c79a5a'), h('#a77c42')), hat='cap',
        hat_colors=(h('#d9473f'), h('#a83430')),
        top=(h('#7fb6e6'), h('#5e94c8')), bottom=(h('#b8a77a'), h('#998a60')),
        shoes=(h('#6a5a4a'), h('#4e4236')),
        carry=('big-backpack',), carry_colors={'c': (h('#4f9a5a'), h('#3b7a46'))},
    ),
    # 할머니: grey bun, maroon cardigan with a white apron, flowered trousers; sweeps her step
    'grandma': Look(
        hair_style='bob', hair=(h('#c9c6d4'), h('#9e9bb0')), extras=('bun',),
        skin=(h('#f6c29a'), h('#dca47e')),
        top=(h('#9a3f55'), h('#7c2f43')), bottom=(h('#5a4a6e'), h('#463a58')),
        shoes=(h('#3d2f2a'), h('#2a201c')), outfit=('apron', 'dots'),
        outfit_colors={'apron': (h('#f4efe6'), h('#dcd6cb')), 'pattern': (h('#d8b0c8'), h('#d8b0c8'))},
        carry=(), carry_colors={'c': (h('#d9b26a'), h('#8a5a3c'))},
    ),
    # 편의점 점원 현진: orange cap and vest over a white shirt, the 7-Eleven till uniform
    'clerk': Look(
        hair_style='short', hair=(h('#2a2420'), h('#1a1614')),
        skin=(h('#ffd3a8'), h('#efb48c')),
        hat='cap', hat_colors=(h('#f47a20'), h('#d46512')),
        top=(h('#f7f4ee'), h('#e4dfd4')), bottom=(h('#2c3a4a'), h('#1e2a36')),
        shoes=(h('#2a2420'), h('#1a1614')), outfit=('vest', 'collar'),
        outfit_colors={'vest': (h('#f47a20'), h('#d46512'))},
        carry=(), carry_colors={'c': (h('#1a8a4a'), h('#106a37'))},
    ),
    # 호텔 프런트 민호: neat black hair, white shirt, navy vest, brass name badge
    'receptionist': Look(
        hair_style='short', hair=(h('#2a2420'), h('#1a1614')),
        skin=(h('#ffd3a8'), h('#efb48c')),
        top=(h('#f7f4ee'), h('#e4dfd4')), bottom=(h('#2c3144'), h('#1e2433')),
        shoes=(h('#2a2420'), h('#1a1614')),
        hat_colors=(h('#e2b04a'), h('#b38328')),
        outfit=('vest', 'badge'),
        outfit_colors={'vest': (h('#2c4a84'), h('#1e3564'))},
        carry=(), carry_colors={'c': (h('#e2b04a'), h('#b38328'))},
    ),
    # 카페 바리스타 지성: warm dark-brown hair, cream shirt, cafe-green apron, dark slacks
    'barista': Look(
        hair_style='short', hair=(h('#4a3228'), h('#322019')),
        skin=(h('#ffd3a8'), h('#efb48c')),
        top=(h('#f5efe4'), h('#dfd6c5')), bottom=(h('#3a3648'), h('#292636')),
        shoes=(h('#3d2f2a'), h('#2a201c')), outfit=('apron',),
        outfit_colors={'apron': (h('#2f6e4b'), h('#225238'))},
        carry=(), carry_colors={'c': (h('#b07a4f'), h('#7a4a2b'))},
    ),
}

# Every resident walks and stands in all four directions. Extras are per resident.
WALK_POSES = (1, 0, 2, 0)  # step A, stand, step B, stand


def frames_for(name: str, look: Look) -> Tuple[Dict[str, Image.Image], Dict[str, List[str]]]:
    frames: Dict[str, Image.Image] = {}
    anims: Dict[str, List[str]] = {}
    for d in DIRS:
        stand = f'{name}/stand-{d}'
        frames[stand] = compose(look, d, 0)
        idle = [stand]
        if d != 'up':
            blink = f'{name}/blink-{d}'
            frames[blink] = compose(look, d, 0, blink=True)
            idle = [stand, stand, stand, blink]
        anims[f'{name}/idle-{d}'] = idle
        walk = []
        for i, pose in enumerate(WALK_POSES):
            if pose == 0:
                walk.append(stand)
                continue
            key = f'{name}/walk-{d}-{i}'
            frames[key] = compose(look, d, pose)
            walk.append(key)
        anims[f'{name}/walk-{d}'] = walk

    if name in ('office-worker', 'mom', 'store-regular'):
        a = f'{name}/phone-0'
        b = f'{name}/phone-1'
        frames[a] = compose(look, 'down', 0, extra=with_phone, carry=[c for c in look.carry if c != 'cup'])
        frames[b] = compose(look, 'down', 0, extra=lambda g, t: {**with_phone(g, t), (7, t + 9): 'g', (8, t + 9): 'z'},
                            carry=[c for c in look.carry if c != 'cup'])
        anims[f'{name}/phone'] = [a, a, b, a, b, b]
    if name == 'grandpa':
        keys = []
        for i, (blink, nod, paper) in enumerate(((False, False, 0), (True, False, 0), (False, False, 1),
                                                  (False, True, -1), (False, False, -1), (True, False, -1))):
            key = f'{name}/sit-{i}'
            frames[key] = sitting(look, blink=blink, nod=nod, paper=paper)
            keys.append(key)
        anims[f'{name}/sit-read'] = [keys[0], keys[0], keys[0], keys[1], keys[0], keys[2], keys[2], keys[0]]
        anims[f'{name}/sit-rest'] = [keys[4], keys[4], keys[5], keys[4], keys[3], keys[3], keys[4]]
    if name == 'grandma':
        keys = []
        for phase in range(3):
            key = f'{name}/sweep-{phase}'
            frames[key] = compose(look, 'down', 0, extra=broom(phase))
            keys.append(key)
        anims[f'{name}/sweep'] = [keys[0], keys[1], keys[2], keys[1]]
    if name == 'barista':
        keys = []
        for phase in range(4):
            key = f'{name}/brew-{phase}'
            frames[key] = compose(look, 'down', 0, extra=brew(phase))
            keys.append(key)
        anims[f'{name}/brew'] = [keys[0], keys[1], keys[1], keys[2], keys[2], keys[3], keys[3]]
    if name == 'clerk':
        keys = []
        for phase in range(4):
            key = f'{name}/scan-{phase}'
            frames[key] = compose(look, 'down', 0, extra=scan(phase))
            keys.append(key)
        anims[f'{name}/scan'] = [keys[0], keys[1], keys[1], keys[2], keys[2], keys[3], keys[3]]
    if name == 'receptionist':
        keys = []
        for phase in range(4):
            key = f'{name}/desk-{phase}'
            frames[key] = compose(look, 'down', 0, extra=desk(phase))
            keys.append(key)
        anims[f'{name}/desk'] = [keys[0], keys[1], keys[1], keys[2], keys[2], keys[3], keys[3]]
    return frames, anims


def build_residents() -> Tuple[Dict[str, Image.Image], Dict[str, List[str]]]:
    frames: Dict[str, Image.Image] = {}
    anims: Dict[str, List[str]] = {}
    for name, look in RESIDENTS.items():
        f, a = frames_for(name, look)
        frames.update(f)
        anims.update(a)
    return frames, anims
