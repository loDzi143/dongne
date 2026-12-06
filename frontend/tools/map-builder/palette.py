"""Dotori-dong palette.

Built from the Kenney RPG Urban Pack ramps (cool lavender greys, teal greens) so the CC0 props
sit naturally next to the custom Korean buildings, plus the project's own Seoul accents
(brick, roof green, sign blue, lamp amber) from src/styles/_tokens.scss.
"""

from canvas import hex_color as h

# Outlines and shadow
OUTLINE = h('#3d3852')
OUTLINE_SOFT = h('#5c586c')
SHADOW = h('#2a2440', 70)
SHADOW_DEEP = h('#2a2440', 110)
SHADOW_SOFT = h('#2a2440', 35)

# Asphalt (Kenney road ramp)
ASPHALT = h('#5c6278')
ASPHALT_DARK = h('#545a6f')
ASPHALT_LIGHT = h('#666c83')
ASPHALT_GUTTER = h('#4b5064')
ALLEY = h('#727789')
ALLEY_DARK = h('#686d80')
ALLEY_LIGHT = h('#7d8295')
PAINT_WHITE = h('#e6eef8')
PAINT_WHITE_WORN = h('#c5ccda')
PAINT_YELLOW = h('#f2c14e')
PAINT_YELLOW_WORN = h('#d6a843')

# Sidewalk blocks (보도블록) and curbs
SIDEWALK = h('#c3bdd0')
SIDEWALK_ALT = h('#cdb6b8')
SIDEWALK_JOINT = h('#a7a1b8')
SIDEWALK_LIGHT = h('#d6d1e1')
CURB = h('#e2dfea')
CURB_SHADOW = h('#8d8ab5')
TACTILE = h('#e9b949')
TACTILE_DARK = h('#c99a2e')
EDGING = h('#d9d6e3')
EDGING_DARK = h('#9c98b5')

# Plaza, deck, lot
PLAZA = h('#d8cfc2')
PLAZA_JOINT = h('#bcb1a3')
PLAZA_LIGHT = h('#e6dfd4')
LOT = h('#aeabbe')
LOT_JOINT = h('#9895ab')
LOT_LIGHT = h('#bab7c9')
DECK = h('#b07a4f')
DECK_DARK = h('#8a5a3a')
DECK_LIGHT = h('#c99263')

# Greenery (Kenney teal greens)
GRASS = h('#3aae8a')
GRASS_DARK = h('#2e9476')
GRASS_LIGHT = h('#49c79c')
LEAF = h('#38cbab')
LEAF_DARK = h('#21837c')
LEAF_LIGHT = h('#42dfab')
SOIL = h('#7d5443')
SOIL_DARK = h('#62402f')
SOIL_LIGHT = h('#94654f')
SAND = h('#e0c48f')
SAND_DARK = h('#c9a874')
SAND_LIGHT = h('#ecd5a6')
PATH = h('#d6c8a5')
PATH_JOINT = h('#bfae88')
PATH_LIGHT = h('#e3d8bb')

FLOWER_PINK = h('#f28fa0')
FLOWER_RED = h('#e0434f')
FLOWER_YELLOW = h('#f5d04c')
FLOWER_WHITE = h('#f6f2ea')
FLOWER_PURPLE = h('#a98be0')

# Brick villas (빌라)
BRICK = h('#b45a46')
BRICK_DARK = h('#96463a')
BRICK_LIGHT = h('#c96d55')
BRICK_BAND = h('#7e3a30')
BRICK2 = h('#9c5a48')
BRICK2_DARK = h('#7f4639')
BRICK2_LIGHT = h('#b26c58')
BRICK3 = h('#c98a5e')
BRICK3_DARK = h('#a86f48')
BRICK3_LIGHT = h('#dba273')

# Rooftops
ROOF_GREEN = h('#3f8f63')
ROOF_GREEN_DARK = h('#327552')
ROOF_GREEN_LIGHT = h('#4ea373')
ROOF_GREY = h('#a9a6ba')
ROOF_GREY_DARK = h('#9592a8')
ROOF_GREY_LIGHT = h('#b8b5c8')
PARAPET = h('#d4d0e2')
PARAPET_FACE = h('#bcb8cf')
PARAPET_SHADOW = h('#8e8aa8')

# Tiled cladding, render, concrete
TILE_WHITE = h('#e4e1ec')
TILE_GREY = h('#c9c5d8')
TILE_SHADOW = h('#a6a2bd')
RENDER_CREAM = h('#eee3cc')
RENDER_CREAM_DARK = h('#d5c7aa')
CONCRETE = h('#b3b0c2')
CONCRETE_DARK = h('#8f8ca4')
CONCRETE_LIGHT = h('#c6c3d4')

# Windows
FRAME = h('#e9ecf4')
FRAME_DARK = h('#a09cca')
GLASS = h('#64aed1')
GLASS_LIGHT = h('#9bd3ea')
GLASS_DARK = h('#4a8db5')
GLASS_SHINE = h('#daeef7')
GLASS_LIT = h('#ffd98a')
GLASS_LIT_LIGHT = h('#ffeab5')
GLASS_LIT_DARK = h('#e9b45c')
INTERIOR = h('#4a4560')
INTERIOR_LIGHT = h('#5c586c')
BARS = h('#4f4a66')

CURTAINS = [h('#f1b089'), h('#f6e0a8'), h('#d9a3c7'), h('#e6eef8'), h('#a8c8e8')]

# Metals, details
METAL = h('#b8b5c9')
METAL_DARK = h('#8d8ab5')
METAL_LIGHT = h('#dedbe8')
GAS_PIPE = h('#e5b83a')
GAS_PIPE_DARK = h('#b58a24')
SIGN_BLUE = h('#1d4f9f')
SIGN_BLUE_LIGHT = h('#3f74c9')
LAMP = h('#e9a62c')
LAMP_LIGHT = h('#ffd27a')
WATER_TANK = h('#dfe3ee')
WATER_TANK_DARK = h('#a9adc4')

# Wood
WOOD = h('#a9673b')
WOOD_DARK = h('#7a4a2b')
WOOD_DEEP = h('#5a3a2a')
WOOD_LIGHT = h('#c77b47')

# Brand colours for the 7-Eleven store (requested by the brief)
SE_ORANGE = h('#f47a20')
SE_GREEN = h('#1a8a4a')
SE_GREEN_DARK = h('#106a37')
SE_RED = h('#e0262f')
SE_WHITE = h('#f6f7f4')

# Hotel
HOTEL_STONE = h('#d8c7a6')
HOTEL_STONE_DARK = h('#bba784')
HOTEL_STONE_LIGHT = h('#e7dabf')
HOTEL_NAVY = h('#2f3a63')
HOTEL_NAVY_LIGHT = h('#45538a')
HOTEL_GOLD = h('#e2b04a')
HOTEL_GOLD_DARK = h('#b8862e')

# Cafe
CAFE_WHITE = h('#f0ebe2')
CAFE_WHITE_DARK = h('#d8d0c2')
CAFE_GREEN = h('#2f6e4b')
CAFE_GREEN_LIGHT = h('#3f8a60')
CAFE_CREAM = h('#f3e6c8')

SIGN_COLORS = [
    (h('#1d4f9f'), h('#f6f2ea')),
    (h('#c8343c'), h('#f6f2ea')),
    (h('#f2c14e'), h('#3d3852')),
    (h('#2f8f5b'), h('#f6f2ea')),
    (h('#f6f2ea'), h('#c8343c')),
    (h('#6a4fb0'), h('#f6f2ea')),
    (h('#e8792f'), h('#f6f2ea')),
]

# Facade materials beyond brick: render (stucco), granite cladding, painted pastels
RENDER_WHITE = h('#ece9f0')
RENDER_WHITE_DARK = h('#cfcbd9')
RENDER_WHITE_LIGHT = h('#f6f4f8')
RENDER_BEIGE = h('#e2cfae')
RENDER_BEIGE_DARK = h('#c7b08c')
RENDER_BEIGE_LIGHT = h('#eedfc3')
STONE = h('#bdb8c6')
STONE_DARK = h('#9d98ad')
STONE_LIGHT = h('#d0ccd8')
PAINT_MINT = h('#bfdccb')
PAINT_MINT_DARK = h('#9cc2ad')
PAINT_MINT_LIGHT = h('#d3e9dc')
PAINT_PEACH = h('#efc9b0')
PAINT_PEACH_DARK = h('#d6a98c')
PAINT_PEACH_LIGHT = h('#f6dbc8')
PAINT_SKY = h('#c4d3ea')
PAINT_SKY_DARK = h('#a2b5d4')
PAINT_SKY_LIGHT = h('#d6e2f2')
# More flat-roof coatings (우레탄 방수): terracotta red and slate blue next to green and grey
ROOF_TERRA = h('#b0705a')
ROOF_TERRA_DARK = h('#965c49')
ROOF_TERRA_LIGHT = h('#c4846c')
ROOF_BLUE = h('#6f86a8')
ROOF_BLUE_DARK = h('#5d7293')
ROOF_BLUE_LIGHT = h('#8399bb')
DOWNSPOUT = h('#9e9ab3')
DOWNSPOUT_DARK = h('#7c7895')
ROAD_RED = h('#9a5a5e')
ROAD_RED_DARK = h('#8a4f54')
ROAD_RED_LIGHT = h('#a86a6c')
