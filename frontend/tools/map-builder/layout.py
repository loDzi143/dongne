"""Dotori-dong (도토리동): the authored street plan of the starter district.

64 x 48 tiles of 16 px. A two-lane main street (도토리로) crosses the map east-west; a
side street runs north from it to a T-junction. Everything else is reached by narrow alleys
(골목), the way real Seoul residential blocks work. The three named places sit in different
corners: the cafe in the north-west, the 7-Eleven on the north-east corner of the junction and
the hotel on its own forecourt in the south.

Buildings face south (3/4 view), so each one's door is on the street or alley below it.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

import buildings as B
import palette as P

# Signboard colours (background, letters) by name, from the shared sign palette.
SIGN = dict(zip(('blue', 'red', 'yellow', 'green', 'white', 'purple', 'orange'), P.SIGN_COLORS))

MAP_W, MAP_H = 64, 48

GROUND_SURFACES = {'grass', 'lot', 'sand', 'bed', 'meadow'}
ROAD_SURFACES = {'road', 'alley', 'side', 'plaza', 'path', 'deck'}


@dataclass
class PlacedBuilding:
    building: B.Building
    tx: int
    ty: int
    place: Optional[Dict[str, str]] = None  # set for the named, interactive places


@dataclass
class Plan:
    w: int = MAP_W
    h: int = MAP_H
    surface: List[List[str]] = field(default_factory=list)
    marks: Dict[Tuple[int, int], List[str]] = field(default_factory=dict)
    tactile: Dict[Tuple[int, int], str] = field(default_factory=dict)
    buildings: List[PlacedBuilding] = field(default_factory=list)
    stamps: List[Tuple[str, int, int]] = field(default_factory=list)
    pole_lines: List[List[Tuple[int, int]]] = field(default_factory=list)
    # service drops: (pole cell, building name, px from the building's left edge)
    drops: List[Tuple[Tuple[int, int], str, int]] = field(default_factory=list)

    def __post_init__(self) -> None:
        self.surface = [['lot'] * self.w for _ in range(self.h)]

    def fill(self, x0: int, y0: int, x1: int, y1: int, surf: str) -> None:
        for y in range(max(0, y0), min(self.h, y1 + 1)):
            for x in range(max(0, x0), min(self.w, x1 + 1)):
                self.surface[y][x] = surf

    def mark(self, x: int, y: int, *marks: str) -> None:
        self.marks.setdefault((x, y), []).extend(marks)

    def put(self, name: str, tx: int, ty: int) -> None:
        self.stamps.append((name, tx, ty))

    def build(self, b: B.Building, tx: int, bottom: int, place: Optional[Dict[str, str]] = None) -> PlacedBuilding:
        placed = PlacedBuilding(b, tx, bottom - b.h + 1, place)
        self.buildings.append(placed)
        return placed


def make_plan() -> Plan:
    p = Plan()

    # ---------------------------------------------------------------- streets
    # Main street 도토리로: road rows 20-23, sidewalks 18-19 (north) and 24-25 (south).
    p.fill(0, 18, 63, 19, 'side')
    p.fill(0, 24, 63, 25, 'side')
    p.fill(0, 20, 63, 23, 'road')
    # Side street north to the top edge: road cols 38-41, sidewalks 36-37 and 42-43.
    p.fill(36, 0, 37, 17, 'side')
    p.fill(42, 0, 43, 17, 'side')
    p.fill(38, 0, 41, 19, 'road')

    # yellow double centre lines (interrupted at crossings and the junction mouth)
    for x in range(64):
        if x in (31, 32, 55, 56) or 38 <= x <= 41:
            continue
        p.mark(x, 21, 'yel_b')
        p.mark(x, 22, 'yel_t')
    for y in range(0, 13):
        p.mark(39, y, 'yel_r')
        p.mark(40, y, 'yel_l')

    # crossings over the main street (west of the junction and near the 7-Eleven)
    for cx in (31, 55):
        for y in range(20, 24):
            p.mark(cx, y, 'zebra_h_w')
            p.mark(cx + 1, y, 'zebra_h_e')
        p.tactile[(cx, 19)] = 'dots_h'
        p.tactile[(cx + 1, 19)] = 'dots_h'
        p.tactile[(cx, 24)] = 'dots_h'
        p.tactile[(cx + 1, 24)] = 'dots_h'
        # stop lines: eastbound traffic uses the south lane, westbound the north lane
        for y in (22, 23):
            p.mark(cx - 2, y, 'stop_e')
        for y in (20, 21):
            p.mark(cx + 3, y, 'stop_w')
    # crossing over the side street, just north of the junction
    for x in range(38, 42):
        p.mark(x, 15, 'zebra_v_n')
        p.mark(x, 16, 'zebra_v_s')
    for y in (15, 16):
        p.tactile[(37, y)] = 'dots_v'
        p.tactile[(42, y)] = 'dots_v'
    for x in (38, 39):
        p.mark(x, 13, 'stop_s')
    for x in (40, 41):
        p.mark(x, 18, 'stop_n')
    # manholes and drains
    for x, y in ((12, 22), (47, 20), (25, 21), (40, 6)):
        p.mark(x, y, 'manhole')
    for x in (5, 19, 44, 60):
        p.mark(x, 20, 'drain_n')
        p.mark(x + 3, 23, 'drain_s')

    # ---------------------------------------------------------------- alleys (골목)
    p.fill(0, 6, 35, 7, 'alley')  # N1 behind the northern villas
    p.fill(16, 8, 17, 17, 'alley')  # N2 down to the main street
    p.fill(44, 7, 63, 8, 'alley')  # NE1
    p.fill(26, 26, 27, 45, 'alley')  # S1 south from the main street
    p.fill(43, 26, 44, 37, 'alley')  # S4
    p.fill(0, 38, 63, 39, 'alley')  # S2 across the south
    p.fill(0, 46, 63, 47, 'alley')  # S3 along the bottom edge
    for x, y in ((10, 6), (10, 7), (55, 7), (55, 8), (49, 38), (49, 39), (8, 46), (8, 47)):
        p.mark(x, y, 'bump_v')
    for x, y in ((26, 31), (27, 31), (16, 11), (17, 11)):
        p.mark(x, y, 'bump_h')
    for x, y in ((22, 6), (34, 38), (5, 47)):
        p.mark(x, y, 'slow')
    for x, y in ((30, 7), (58, 46)):
        p.mark(x, y, 'manhole')

    # ---------------------------------------------------------------- north-west
    # Row of villas along alley N1 (fronts on row 5).
    p.build(B.villa('nw-villa-a', 6, 3, windows='quad', entrance='tile', brick='red', rooftop=('tank', 'pots', 'ac'),
                    crown_roof='terracotta', details=('downspout', 'dish', 'airing')), 0, 5)
    p.build(B.house('nw-house-a', 6, 'slate'), 7, 5)
    p.build(B.villa('nw-villa-b', 6, 4, entrance='glass', piloti=True, roof='blue', wall='render-white',
                    rooftop=('hut', 'tank', 'antenna'), details=('cable', 'mailbox', 'cctv')), 18, 5)
    p.build(B.villa('nw-villa-c', 5, 3, windows='grille', entrance='poly', wall='paint-peach', roof='terra', balcony='open',
                    rooftop=('laundry', 'tank', 'pots'), details=('downspout',)), 25, 5)
    p.build(B.villa('nw-villa-d', 4, 3, windows='quad', brick='red', ground_wall='stone', rooftop=('garden', 'tank'),
                    details=('stairs',)), 32, 5)
    p.fill(13, 0, 17, 5, 'grass')
    p.put('tree_big', 14, 1)
    p.put('tree_round', 16, 2)
    p.put('bush', 15, 4)
    p.put('tub0', 13, 5)
    p.put('tub1', 16, 5)
    p.put('recycling', 30, 5)

    # The cafe block (fronts on the main street), set back behind a wooden terrace.
    p.build(B.cafe(), 2, 15, place={'id': 'cafe', 'label': '카페', 'labelEn': 'Cafe'})
    p.fill(1, 16, 10, 17, 'deck')
    p.fill(0, 8, 9, 10, 'grass')
    p.fill(0, 11, 1, 17, 'grass')
    p.fill(2, 8, 4, 9, 'bed')
    p.put('cafe_table', 2, 16)
    p.put('cafe_table', 4, 17)
    p.put('cafe_table', 6, 16)
    p.put('a_board', 9, 17)
    p.put('flower_pots', 1, 17)
    p.put('flower_pots', 9, 16)
    p.put('bike_mint', 7, 17)
    p.put('tree_round', 0, 12)
    p.put('tree_big', 0, 9)
    p.put('tree_small', 5, 9)
    p.put('bush', 7, 9)
    p.put('autumn_small', 9, 9)
    p.put('hedge1', 1, 14)
    p.fill(10, 8, 15, 13, 'lot')
    p.build(B.villa('nw-villa-e', 6, 4, entrance='glass', rail='glass', piloti=True, roof='grey', wall='stone', frame=P.OUTLINE_SOFT,
                    rooftop=('tank', 'vent', 'solar'), details=('cable', 'dish', 'airing')), 10, 13)
    p.build(B.house('nw-house-b', 5, 'terracotta', wall=P.RENDER_WHITE, gate=P.CAFE_GREEN, fence='stone'), 11, 17)
    p.put('tub2', 10, 15)
    p.put('scooter', 10, 17)

    # Shops and an officetel between alley N2 and the side street, a small car park behind.
    p.build(B.shops('nw-shops', 9, 3, [3, 3, 3], names=('약국', '분식', '세탁소'),
                    signs=(SIGN['green'], SIGN['orange'], SIGN['blue']), blade='학원'), 18, 17)
    p.fill(18, 8, 35, 11, 'lot')
    parking(p, 19, 9, 10, cars={19: 'car_red_front', 20: 'taxi_front', 22: 'truck_front',
                                 25: 'car_red_back', 26: 'car_red_front'})
    p.fill(30, 8, 35, 10, 'grass')
    p.put('tree_big', 30, 8)
    p.put('bush', 32, 10)
    p.put('tree_round', 34, 8)
    p.fill(18, 8, 28, 8, 'grass')
    for x in (18, 21, 24, 27):
        p.put('hedge1', x, 8)
    p.build(B.officetel('nw-officetel', 6, 5), 29, 17)
    p.put('crates', 19, 18)
    p.put('scooter', 24, 18)
    p.put('vending', 28, 16)
    p.put('hedge1', 35, 16)
    p.put('flower_pots', 35, 14)

    # ---------------------------------------------------------------- north-east
    p.build(B.villa('ne-villa-a', 6, 4, windows='grille', entrance='poly', rail='bars', brick='red', piloti=True, crown_roof='slate',
                    rooftop=('tank', 'pots', 'dish'), details=('mailbox', 'downspout')), 45, 6)
    p.build(B.villa('ne-villa-b', 6, 3, windows='quad', entrance='tile', wall='render-beige', ground_wall='brick:brown', roof='terra',
                    balcony='mixed', rooftop=('deck', 'vent', 'tank'), details=('stairs', 'cable')), 52, 6)
    p.build(B.house('ne-house-a', 5, 'green', gate=P.WOOD_DARK, fence='render-beige'), 59, 6)
    p.put('tub0', 51, 6)
    p.put('tree_round', 44, 3)
    p.fill(52, 0, 58, 1, 'grass')
    p.put('tree_small', 53, 0)
    p.put('bush', 56, 0)

    # The 7-Eleven on the junction corner, with its terrace tables.
    p.build(B.seven_eleven(), 44, 16,
            place={'id': 'seven-eleven', 'label': '7-eleven', 'labelEn': '7-Eleven'})
    p.fill(44, 17, 51, 17, 'side')
    p.put('store_table', 46, 16)
    p.put('store_table', 49, 16)
    p.put('bin', 44, 17)
    p.build(B.shops('ne-shops', 6, 3, [3, 3], names=('미용실', '부동산'),
                    signs=(SIGN['purple'], SIGN['yellow']), blade='치과', roof='terra'), 52, 17)
    p.build(B.villa('ne-villa-c', 5, 3, windows='quad', entrance='glass', wall='paint-mint', roof='blue', rooftop=('garden', 'tank'),
                    details=('dish', 'downspout')), 59, 17)
    p.fill(44, 9, 63, 10, 'grass')
    p.fill(51, 11, 51, 17, 'lot')
    p.fill(57, 9, 63, 10, 'lot')
    parking(p, 57, 9, 10, cars={57: 'car_red_front', 59: 'taxi_front', 62: 'truck_front'}, end=63)
    p.put('tree_big', 44, 9)
    p.put('tree_round', 47, 9)
    p.put('bush', 49, 10)
    p.put('tree_big', 52, 9)
    p.put('tree_small2', 55, 10)
    p.put('autumn_small', 51, 12)
    p.put('tub1', 51, 15)

    # ---------------------------------------------------------------- main street furniture
    for x in (3, 13, 23, 46, 58):
        p.put('lamp', x, 18)  # north side, pole at the curb (row 19)
    for x in (6, 20, 36, 50, 61):
        p.put('lamp', x, 23)  # south side, head leans over the road
    for x in (9, 28, 35, 53):
        p.mark(x, 19, 'tree_pit')
        p.put({28: 'ginkgo', 53: 'ginkgo'}.get(x, 'tree_round' if x % 2 else 'tree_big'), x, 18)
    for x in (16, 30, 47, 59):
        p.mark(x, 25, 'tree_pit')
        p.put({47: 'autumn_round', 16: 'ginkgo', 59: 'zelkova'}.get(x, 'tree_round'), x, 24)
    p.put('bus_stop', 9, 24)
    p.put('ped_signal', 30, 18)
    p.put('ped_signal', 33, 24)
    p.put('ped_signal', 54, 18)
    p.put('ped_signal', 57, 24)
    p.put('ped_signal', 37, 13)
    p.put('street_sign', 43, 16)
    p.put('street_sign', 25, 24)
    p.put('postbox', 34, 18)
    p.put('hydrant', 52, 19)
    p.put('bin', 2, 24)
    p.put('bike_blue', 22, 25)
    p.put('bollard', 16, 19)
    p.put('bollard', 17, 19)
    p.put('cone', 44, 24)
    p.put('bike_rack', 40, 24)

    # ---------------------------------------------------------------- south-west park (쌈지공원)
    p.fill(0, 26, 13, 37, 'grass')
    p.fill(5, 26, 6, 37, 'path')
    p.fill(1, 33, 12, 34, 'path')
    p.fill(8, 27, 12, 31, 'sand')
    p.fill(1, 35, 4, 36, 'bed')
    p.fill(1, 26, 3, 27, 'bed')
    p.fill(8, 35, 12, 36, 'meadow')
    p.build(B.pavilion(), 1, 31)
    p.put('slide', 8, 28)
    p.put('swing', 10, 28)
    p.put('gym', 10, 35)
    p.put('bench', 7, 32)
    p.put('bench', 1, 32)
    for x, y, kind in ((0, 26, 'tree_round'), (0, 36, 'tree_big'), (4, 27, 'conifer_small'), (7, 26, 'tree_big'),
                       (13, 26, 'autumn_big'), (13, 31, 'tree_round'), (13, 35, 'tree_big'),
                       (7, 36, 'tree_small2'), (4, 32, 'bush'), (0, 30, 'tree_small')):
        p.put(kind, x, y)
    p.put('bin', 7, 34)

    # villa car park and two villas on alley S2
    p.fill(14, 26, 25, 26, 'grass')
    for x in (14, 17, 20, 23):
        p.put('hedge1', x, 26)
    parking(p, 14, 28, 29, cars={14: 'car_red_front', 15: 'taxi_front', 17: 'truck_front',
                                  20: 'car_red_back', 22: 'car_red_front'}, end=24)
    p.build(B.villa('sw-villa-a', 6, 4, entrance='poly', rail='bars', brick='brown', piloti=True,
                    rooftop=('hut', 'tank', 'antenna'), details=('cctv', 'cable', 'airing')), 14, 37)
    p.build(B.villa('sw-villa-b', 5, 3, windows='quad', entrance='tile', wall='render-white', crown_roof='slate', balcony='open',
                    rooftop=('pots', 'tank'), details=('mailbox',)), 20, 37)
    p.put('recycling', 23, 31)
    p.put('tree_round', 25, 27)
    p.put('tree_small', 25, 30)
    p.put('tub2', 25, 36)

    # ---------------------------------------------------------------- the hotel and its forecourt
    p.fill(28, 26, 42, 37, 'lot')
    p.build(B.hotel(), 30, 35, place={'id': 'hotel', 'label': '호텔', 'labelEn': 'Hotel'})
    p.fill(28, 36, 42, 37, 'plaza')
    p.fill(28, 26, 29, 35, 'grass')
    p.fill(42, 26, 42, 35, 'grass')
    p.put('flag_kr', 30, 35)
    p.put('flag_navy', 31, 35)
    p.put('flag_white', 41, 35)
    p.put('taxi_side', 34, 36)
    p.put('tree_planter', 28, 34)
    p.put('tree_planter', 42, 34)
    p.put('conifer', 28, 27)
    p.put('conifer', 42, 27)
    p.put('conifer_small', 28, 31)
    p.put('conifer_small', 42, 31)
    p.put('bollard', 29, 37)
    p.put('bollard', 42, 37)

    # ---------------------------------------------------------------- south-east
    p.fill(45, 26, 52, 26, 'grass')
    p.put('tree_small', 45, 26)
    p.put('bush', 48, 26)
    p.put('tree_small2', 51, 26)
    p.build(B.villa('se-villa-a', 6, 3, windows='grille', entrance='glass', rail='glass', brick='red', rooftop=('tank', 'laundry', 'vent'),
                    details=('stairs', 'dish')), 46, 31)
    p.fill(53, 26, 63, 31, 'grass')
    p.fill(55, 28, 60, 28, 'path')
    p.put('tree_big', 54, 26)
    p.put('autumn_big', 58, 26)
    p.put('tree_round', 62, 26)
    p.put('bench', 56, 29)
    p.put('bush', 53, 30)
    p.put('tree_small2', 61, 30)
    p.put('flower_pots', 59, 30)
    p.build(B.villa('se-villa-b', 6, 4, entrance='poly', wall='stone', roof='grey', piloti=True,
                    rooftop=('tank', 'pots', 'ac'), details=('cable', 'cctv')), 45, 37)
    p.build(B.shops('se-shops', 6, 2, [3, 3], names=('치킨', '꽃집'),
                    signs=(SIGN['red'], SIGN['green']), roof='blue',
                    rooftop=('ac', 'vent', 'tank', 'garden')), 52, 37)
    p.build(B.house('se-house-a', 5, 'slate', wall=P.PAINT_MINT_LIGHT, gate=P.SE_RED), 59, 37)
    p.put('scooter', 51, 36)
    p.put('vending', 51, 33)

    # ---------------------------------------------------------------- bottom row along alley S3
    p.build(B.villa('s-villa-a', 6, 3, windows='quad', entrance='glass', wall='paint-sky', roof='blue', balcony='open',
                    rooftop=('tank', 'garden', 'pots')), 0, 45)
    p.build(B.villa('s-villa-b', 6, 4, windows='grille', rail='bars', brick='red', piloti=True, rooftop=('hut', 'tank', 'ac'),
                    details=('cable', 'airing')), 7, 45)
    p.build(B.house('s-house-a', 5, 'terracotta', gate=P.HOTEL_NAVY, fence='brick:brown'), 14, 45)
    p.build(B.villa('s-villa-c', 6, 3, entrance='poly', wall='render-beige', crown_roof='terracotta',
                    rooftop=('laundry', 'tank'), details=('downspout',)), 19, 45)
    p.build(B.villa('s-villa-d', 6, 3, windows='quad', entrance='tile', rail='glass', brick='red', ground_wall='stone', rooftop=('tank', 'deck'),
                    details=('dish', 'mailbox')), 28, 45)
    p.build(B.house('s-house-b', 6, 'green', wall=P.RENDER_WHITE, gate=P.SE_GREEN_DARK, fence='stone'), 35, 45)
    p.build(B.officetel('s-officetel', 6, 4), 41, 45)
    p.build(B.villa('s-villa-e', 6, 4, windows='grille', entrance='glass', brick='tan', piloti=True, roof='terra',
                    rooftop=('tank', 'pots', 'antenna'), details=('cctv',)), 48, 45)
    p.build(B.villa('s-villa-f', 5, 3, windows='quad', rail='glass', wall='render-white', frame=P.OUTLINE_SOFT, crown_roof='green',
                    rooftop=('ac', 'tank'), details=('downspout',)), 55, 45)
    p.put('tree_round', 34, 44)
    p.put('tub0', 13, 45)
    p.put('tub1', 25, 45)
    p.put('autumn_small', 54, 45)

    # ---------------------------------------------------------------- street kit (Korean details)
    # Guide blocks from the crossings towards the buildings and up the side street.
    for y in range(0, 13):
        p.tactile[(37, y)] = 'line_v'
    for x, y in ((31, 18), (32, 25), (55, 18), (56, 25)):
        p.tactile[(x, y)] = 'line_v'
    # traffic signs: 30 zone and school zone on the side street, crossing signs at the zebras
    p.put('sign_30', 42, 1)
    p.put('sign_school', 36, 7)
    p.put('sign_crossing', 43, 13)
    p.put('sign_crossing', 34, 24)
    p.put('guardrail', 26, 19)
    p.put('guardrail', 59, 19)
    p.put('guardrail', 44, 25)
    p.put('street_bin', 12, 24)
    p.put('street_bin', 45, 18)
    p.put('banner', 13, 24)
    p.put('bike_rack', 60, 18)
    p.put('kick_green', 21, 25)
    p.put('kick_purple', 48, 18)
    p.put('kick_green', 60, 25)
    # power and telecom boxes tucked against walls and lots
    p.put('elec_box', 35, 17)
    p.put('transformer', 60, 11)
    p.put('telecom_box', 17, 25)
    p.put('telecom_box', 40, 41)
    p.put('elec_box', 13, 41)
    # bins by the villas, not on the sidewalk: food waste next to each recycling corner
    p.put('food_bin', 13, 40)
    p.put('recycling', 14, 40)
    p.put('recycling', 60, 40)
    p.put('food_bin', 62, 40)
    p.put('food_bin', 51, 32)
    # a little street food: a snack stall by the shops, a hotteok cart, a tent by the park
    p.put('tteokbokki', 27, 14)
    p.put('hotteok', 52, 24)
    p.put('drinks', 4, 24)
    p.put('pojangmacha', 59, 31)
    p.put('stools', 62, 32)
    p.put('stools', 16, 32)
    # everyday life: parcels at doors, pots, a drying rack, a park map and a post clock
    p.put('parcels', 28, 5)
    p.put('parcels', 57, 45)
    p.put('parcels', 51, 45)
    p.put('big_pots', 2, 5)
    p.put('big_pots', 31, 45)
    p.put('big_pots', 59, 17)
    p.put('laundry_rack', 33, 9)
    p.put('info_board', 7, 28)
    p.put('clock', 55, 27)
    # greenery: pines by the hotel, cherries and azaleas, stones and clipped boxwood
    p.put('pine', 29, 28)
    p.put('pine', 42, 29)
    p.put('cherry', 53, 27)
    p.put('cherry', 60, 26)
    p.put('cherry', 46, 9)
    p.put('cherry', 13, 28)
    for x, y in ((19, 8), (25, 8), (54, 31), (62, 29), (29, 31)):
        p.put('azalea', x, y)
    for x, y in ((12, 36), (62, 31), (57, 30)):
        p.put('rocks', x, y)
    p.put('boxwood', 29, 33)
    p.put('boxwood', 42, 33)
    p.put('fence', 1, 37)
    p.put('fence', 3, 37)
    p.put('fence', 61, 28)

    # ---------------------------------------------------------------- polish: lots and back alleys
    # A narrow three-storey villa on the empty corner lot at the east end of alley S3.
    p.build(B.villa('s-villa-g', 3, 3, wall='render-white', ground_wall='brick:tan', roof='terra',
                    balcony='open', windows='grille', entrance='glass', rail='bars',
                    rooftop=('tank', 'pots'), details=('downspout', 'mailbox')), 61, 45)
    # Residents' parking behind the bottom row, with an accessible bay and a keep-clear box.
    parking(p, 35, 40, 41, cars={35: 'car_white_front', 36: 'car_black_front', 39: 'car_silver_back'},
            end=39)
    p.mark(38, 40, 'bay_dis')
    p.mark(38, 41, 'bay_dis_b')
    p.mark(34, 40, 'hatch')
    p.mark(34, 41, 'hatch')
    # More cars in the existing car parks: mostly white, silver and black, some bays left free.
    p.put('car_white_front', 23, 9)
    p.put('car_silver_front', 28, 9)
    p.put('car_white_front', 18, 28)
    p.put('car_black_back', 21, 28)
    p.mark(16, 28, 'bay_dis')
    p.mark(16, 29, 'bay_dis_b')
    p.put('car_white_back', 60, 9)
    p.put('car_silver_side', 8, 0)
    p.put('truck_side', 60, 0)
    p.put('car_white_side', 16, 40)
    # Motorbike bays by the 7-Eleven lot and the back alley.
    for x in range(52, 57):
        p.mark(x, 11, 'moto')
    p.put('scooter', 52, 11)
    p.put('bike_mint', 53, 11)
    p.put('kick_purple', 55, 11)
    p.put('car_bollards', 57, 11)
    for x in (29, 30, 31):
        p.mark(x, 40, 'moto')
    p.put('scooter', 29, 40)
    p.put('bike_blue', 31, 40)
    p.put('kick_green', 30, 1)
    p.put('bike_rack', 1, 40)
    p.put('bike_blue', 3, 40)
    # Small things that make the back alleys lived in.
    p.put('notice_board', 54, 40)
    p.put('vending_coffee', 60, 41)
    p.put('planter', 4, 40)
    p.put('hydrangea', 47, 40)
    # stop words painted where the alleys meet the bigger streets (정지)
    for (x, y) in ((16, 16), (26, 27), (43, 27)):
        p.mark(x, y, 'word:정지:0')
        p.mark(x + 1, y, 'word:정지:1')
    # red school-zone surfacing on the side street by the school-zone sign
    for y in range(0, 6):
        for x in range(38, 42):
            p.mark(x, y, 'red')

    # ---------------------------------------------------------------- polish: doorsteps
    doors = {pb.building.name: pb for pb in p.buildings}

    def by_door(name: str, prop: str, dx: int) -> None:
        pb = doors[name]
        p.put(prop, pb.tx + pb.building.door[0] // B.T + dx, pb.ty + pb.building.h - 1)

    by_door('nw-villa-c', 'shoes', 1)
    by_door('se-villa-a', 'shoes', -1)
    by_door('s-villa-c', 'shoes', 1)
    by_door('ne-villa-b', 'parcels', 1)
    by_door('sw-villa-b', 'parcels', -1)
    by_door('s-villa-d', 'parcels', 1)
    by_door('ne-villa-c', 'flower_pots', -1)
    by_door('nw-villa-b', 'big_pots', -1)
    by_door('s-villa-f', 'flower_pots', 1)
    by_door('s-villa-g', 'parcels', 1)
    by_door('nw-shops', 'flyers', -1)
    by_door('ne-shops', 'a_board', 1)
    p.put('flower_pots', 55, 37)  # the flower shop's buckets out front
    p.put('big_pots', 56, 37)

    # ---------------------------------------------------------------- polish: greenery
    p.put('hydrangea', 3, 32)
    p.put('tuft', 10, 32)
    p.put('zelkova', 13, 33)
    p.put('maple', 7, 30)
    p.put('hydrangea', 0, 33)
    p.put('azalea', 9, 37)
    p.put('tuft', 12, 37)
    p.put('rocks', 7, 37)
    p.put('tuft', 60, 29)
    p.put('maple', 63, 26)
    p.put('tuft', 45, 27)

    # ---------------------------------------------------------------- utility poles and wires
    # Lines follow the streets; a span crosses the side street like real feeder lines do.
    north = [(6, 5), (17, 5), (24, 5), (31, 4)]
    main_n = [(0, 18), (12, 18), (27, 18)]
    side = [(36, 4), (36, 12), (43, 12), (44, 6), (51, 5), (58, 6)]
    south = [(25, 37), (43, 37)]
    bottom = [(6, 45), (25, 44), (47, 45), (60, 45)]
    for line in (north, main_n, side, south, bottom):
        for x, y in line:
            p.put('pole', x, y - 2)
        p.pole_lines.append(line)
    # Service drops: single lines from a pole's crossarm to the top of a facade.
    p.drops += [
        ((6, 5), 'nw-villa-a', 82), ((24, 5), 'nw-villa-c', 14), ((44, 6), 'ne-villa-a', 14),
        ((58, 6), 'ne-villa-b', 84), ((6, 45), 's-villa-b', 22), ((25, 44), 's-villa-c', 84),
        ((47, 45), 's-villa-e', 14), ((60, 45), 's-villa-g', 8), ((25, 37), 'sw-villa-b', 14),
    ]
    return p


def parking(p: Plan, x0: int, y_top: int, y_bottom: int, cars: Dict[int, str], end: Optional[int] = None) -> None:
    """A row of nose-in parking bays (one tile wide, two tall) with painted separators."""
    x1 = end if end is not None else x0 + 10
    for x in range(x0, x1 + 1):
        p.surface[y_top][x] = 'lot'
        p.surface[y_bottom][x] = 'lot'
        p.mark(x, y_top, 'bay_top', 'wheel_stop')
        p.mark(x, y_bottom, 'bay_bot')
    if x1 + 1 < p.w and p.surface[y_top][x1 + 1] == 'lot':
        p.mark(x1 + 1, y_top, 'bay_top')
        p.mark(x1 + 1, y_bottom, 'bay_bot')
    for x, car in cars.items():
        p.put(car, x, y_top)
