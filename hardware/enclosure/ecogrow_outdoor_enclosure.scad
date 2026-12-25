// =============================================================================
// EcoGrow Smart Care v3.5.1 — Sealed Outdoor Wall-Mount Enclosure (IP65-style)
// Matched to ecogrow_controller_4l.kicad_pcb (165 x 110 mm, 4-layer)
// Orientation when wall-mounted: +Y = UP (sky), -Y = DOWN (glands / drip-loop)
// =============================================================================

// Render selector: "base" | "lid" | "gasket" | "assembled" | "exploded"
part = "assembled";
$fn = 48;

// --- PCB measured dimensions (origin = PCB lower-left corner, +X right, +Y up) ---
pcb_w = 165.0;
pcb_h = 110.0;
pcb_t = 1.6;
pcb_holes = [
    [5.0,   5.0],
    [160.0, 5.0],
    [5.0,   105.0],
    [160.0, 105.0]
];

// Shift PCB inside cavity: +9 mm up leaves 24 mm bottom gland/wire bay & 6 mm top RF margin
pcb_ox = 0.0;
pcb_oy = 9.0;

// --- Sealed outdoor enclosure dimensions ---
inner_w     = 201.0;    // 18 mm left + 165 mm PCB + 18 mm right
inner_h     = 140.0;    // 24 mm bottom + 110 mm PCB + 6 mm top
wall        = 4.6;      // thick wall accommodating continuous gasket groove
floor_t     = 3.0;
lid_t       = 3.0;
standoff_h  = 6.0;      // clears THT solder leads beneath PCB
standoff_od = 7.0;
standoff_id = 2.8;      // M3 self-tapping pilot hole for PCB
inner_top_h = 22.0;     // clears ~15.8 mm Songle relays + wires (+6.2 mm headroom)

outer_w     = inner_w + 2 * wall;     // 210.2
outer_h     = inner_h + 2 * wall;     // 149.2
base_h      = floor_t + standoff_h + pcb_t + inner_top_h; // 32.6
total_h     = base_h + lid_t;         // 35.6
z_pcb_bot   = floor_t + standoff_h;   // 9.0
z_pcb_top   = z_pcb_bot + pcb_t;      // 10.6

// Smooth industrial rounded corners — routes gasket cleanly inside the 4 corner M4 bosses
inner_r     = 13.5;
outer_r     = inner_r + wall;         // 18.1

// --- Gasket groove (base rim) & compression tongue (lid underside) ---
gasket_offset = wall / 2;             // centered on wall thickness (2.3 mm)
gasket_w      = 2.6;                  // fits Ø2.5–3.0 mm silicone cord or printed TPU ring
gasket_depth  = 1.8;
gasket_r      = inner_r + gasket_offset; // 15.8
gasket_cw     = inner_w + 2 * gasket_offset; // 205.6
gasket_ch     = inner_h + 2 * gasket_offset; // 144.6

tongue_w      = 2.0;
tongue_h      = 1.3;                  // compresses gasket ~0.5–0.7 mm when screwed down

// --- Overhanging rain drip skirt on lid ---
skirt_t       = 2.2;
skirt_drop    = 3.5;
skirt_clear   = 0.35;

// --- 4x External-corner M4 lid screw bosses (OUTSIDE the continuous gasket seal!) ---
boss_r_x      = outer_w / 2 - 2.0;    // ±103.1 (clears gasket groove + M4 counterbore cleanly)
boss_r_y      = outer_h / 2 - 2.0;    // ±72.6
boss_od       = 13.5;
lid_screw_id  = 4.4;                  // M4 clearance through lid
lid_cb_dia    = 7.8;                  // M4 socket head counterbore
lid_cb_depth  = 2.0;
base_screw_id = 3.4;                  // M4 self-tapping pilot in base (use 5.6 for brass heat-set)
base_screw_dp = 16.0;

// --- Bottom-only PG cable gland entries (-Y wall, gravity drip-loop safe) ---
// [x_center, hole_diameter, label]
glands = [
    [-68.0, 15.5, "12V IN"],      // PG9
    [-22.0, 20.5, "VALVES 1-3"],  // PG13.5
    [ 24.0, 20.5, "VALVES 4-6"],  // PG13.5
    [ 68.0, 20.5, "SOIL 1-6"]     // PG13.5
];
gland_cz = floor_t + 14.0;        // 17.0 mm (clears floor, gasket, and lid skirt!)

// --- Heavy-duty wall-mount ears (M5 brick/concrete wall anchors) ---
ear_y_positions = [-42.0, 42.0];
ear_t           = 4.5;
ear_w           = 16.0;
ear_h           = 20.0;
ear_hole_d      = 5.2;            // M5 screw clearance

// --- Coordinate helpers (PCB lower-left -> centered enclosure) ---
function cx(px) = px - pcb_w / 2 + pcb_ox;
function cy(py) = py - pcb_h / 2 + pcb_oy;

module rrect_2d(w, h, r) {
    offset(r = r)
        square([w - 2 * r, h - 2 * r], center = true);
}

module rbox(w, h, z, r) {
    linear_extrude(height = z)
        rrect_2d(w, h, r);
}

module ring_2d(cw, ch, r, thickness) {
    difference() {
        rrect_2d(cw + thickness, ch + thickness, r + thickness / 2);
        rrect_2d(cw - thickness, ch - thickness, max(0.5, r - thickness / 2));
    }
}

module base_outer_2d() {
    union() {
        rrect_2d(outer_w, outer_h, outer_r);
        for (sx = [-1, 1], sy = [-1, 1]) {
            hull() {
                translate([sx * boss_r_x, sy * boss_r_y])
                    circle(d = boss_od);
                translate([sx * (outer_w / 2 - outer_r), sy * (outer_h / 2 - outer_r)])
                    circle(r = outer_r);
            }
        }
    }
}

module wall_mount_ear() {
    pad_t = 2.0; // keeps back wall 2 mm off house wall so rainwater drains cleanly behind box
    difference() {
        union() {
            linear_extrude(height = ear_t)
                hull() {
                    translate([0, 0]) square([2.0, ear_h], center = true);
                    translate([ear_w - 6.0, 0]) circle(d = ear_h);
                }
            // Rear standoff spacer pad
            translate([ear_w - 6.0, 0, -pad_t])
                cylinder(h = pad_t + 0.1, d = ear_h - 2.0);
        }
        translate([ear_w - 6.0, 0, -pad_t - 0.5])
            cylinder(h = ear_t + pad_t + 1.0, d = ear_hole_d);
    }
}

// --- Internal cable-management primitives ---
module ziptie_bridge(bw = 11.0, bd = 7.0, bh = 5.5, slot_w = 5.0, slot_h = 3.0) {
    // Arch bridge oriented so zip-tie loops along X/Y under cable entering from -Y gland
    difference() {
        translate([0, 0, bh / 2])
            cube([bw, bd, bh], center = true);
        translate([0, 0, slot_h / 2 - 0.05])
            cube([slot_w, bd + 2.0, slot_h + 0.1], center = true);
    }
}

module wire_u_clip(inner_w_ch = 6.5, clip_len = 8.0, clip_h = 11.0, t = 2.0) {
    // Open-top U-channel clip with slight inward retention lips at top
    difference() {
        translate([0, 0, clip_h / 2])
            cube([inner_w_ch + 2 * t, clip_len, clip_h], center = true);
        translate([0, 0, t + clip_h / 2])
            cube([inner_w_ch, clip_len + 2.0, clip_h], center = true);
    }
    // Small retention nubs at top opening so cables snap in cleanly
    for (sx = [-1, 1]) {
        translate([sx * (inner_w_ch / 2 - 0.45), 0, clip_h - 1.0])
            cube([1.1, clip_len, 1.4], center = true);
    }
}

// --- Base enclosure (completely sealed on top/left/right) ---
module outdoor_base() {
    difference() {
        union() {
            // Main watertight body with corner screw boss lobes
            linear_extrude(height = base_h)
                base_outer_2d();

            // 4x Heavy-duty wall-mount ears on left/right edges
            for (ey = ear_y_positions) {
                translate([outer_w / 2 - 1.0, ey, 0])
                    wall_mount_ear();
                translate([-outer_w / 2 + 1.0, ey, 0])
                    mirror([1, 0, 0])
                        wall_mount_ear();
            }
        }

        // Inner cavity (completely smooth floor + thick walls)
        translate([0, 0, floor_t])
            rbox(inner_w, inner_h, base_h + 1.0, inner_r);

        // Continuous gasket groove in top rim of wall
        translate([0, 0, base_h - gasket_depth])
            linear_extrude(height = gasket_depth + 0.5)
                ring_2d(gasket_cw, gasket_ch, gasket_r, gasket_w);

        // 4x M4 corner screw pilot holes (outside gasket groove!)
        for (sx = [-1, 1], sy = [-1, 1]) {
            translate([sx * boss_r_x, sy * boss_r_y, base_h - base_screw_dp])
                cylinder(h = base_screw_dp + 0.5, d = base_screw_id);
        }

        // Bottom-only PG cable gland holes (-Y wall)
        for (g = glands) {
            translate([g[0], -outer_h / 2 + wall / 2, gland_cz])
                rotate([90, 0, 0])
                    cylinder(h = wall + 8.0, d = g[1], center = true);
        }
    }

    // 4x M3 PCB standoffs (6 mm tall to clear THT pins)
    for (p = pcb_holes) {
        translate([cx(p[0]), cy(p[1]), floor_t]) {
            difference() {
                cylinder(h = standoff_h, d = standoff_od);
                translate([0, 0, -0.5])
                    cylinder(h = standoff_h + 1.0, d = standoff_id);
            }
        }
    }

    // 2x center support ribs under relay row
    for (rx = [49.0, 91.5]) {
        translate([cx(rx), cy(26.0), floor_t + standoff_h / 2])
            cube([4.5, 14.0, standoff_h], center = true);
    }

    // 4x Strain-relief zip-tie bridges spaced well behind the PG13.5 locknut swing zone (-70..-63)
    for (g = glands) {
        translate([g[0], -53.0, floor_t])
            ziptie_bridge(bw = 11.0, bd = 6.0, bh = 4.5, slot_w = 5.0, slot_h = 2.6);
    }

    // Left channel wire guides (12V IN -> J1 barrel jack)
    for (wy = [-18.0, 18.0]) {
        translate([-91.5, wy, floor_t])
            wire_u_clip(inner_w_ch = 6.5, clip_len = 8.0, clip_h = 11.0, t = 2.0);
    }

    // Right channel wire guides (SOIL 1-6 -> right PG13.5 gland)
    for (wy = [-28.0, 4.0, 36.0]) {
        translate([91.5, wy, floor_t])
            wire_u_clip(inner_w_ch = 8.5, clip_len = 8.0, clip_h = 12.0, t = 2.0);
    }

    // Bottom channel divider tabs (separate 12V / Valve 1-3 / Valve 4-6 / Soil bundles)
    for (dx = [-45.0, 46.0]) {
        translate([dx, -55.0, floor_t + 5.5])
            cube([2.6, 10.0, 11.0], center = true);
    }
}

// --- Printable TPU gasket / O-ring seal ---
module outdoor_gasket() {
    linear_extrude(height = 2.6)
        ring_2d(gasket_cw, gasket_ch, gasket_r, gasket_w - 0.15);
}

// --- Onboard LED positions (kept on PCB for diagnostics; lid is 100% solid sealed) ---
led_rly_xs   = [-59.0, -37.8, -16.6, 4.6, 25.8, 47.0];
led_rly_y    = -2.80;
led_pwr_pos  = [-70.50, 25.50];
led_stat_pos = [6.00, 26.00];

// --- 100% Solid sealed outdoor lid (Option A — NO holes on front face!) ---
module outdoor_lid() {
    difference() {
        union() {
            // Solid sealed top plate matching base + corner boss lobes
            translate([0, 0, base_h])
                linear_extrude(height = lid_t)
                    base_outer_2d();

            // Compression tongue pressing down into gasket groove
            translate([0, 0, base_h - tongue_h])
                linear_extrude(height = tongue_h + 0.1)
                    ring_2d(gasket_cw, gasket_ch, gasket_r, tongue_w);

            // Overhanging rain drip skirt wrapping 360 deg outside base rim
            translate([0, 0, base_h - skirt_drop])
                linear_extrude(height = skirt_drop + 0.1)
                    difference() {
                        offset(r = skirt_clear + skirt_t) base_outer_2d();
                        offset(r = skirt_clear) base_outer_2d();
                    }
        }

        // 4x M4 corner through-holes + counterbore for socket cap screws
        for (sx = [-1, 1], sy = [-1, 1]) {
            translate([sx * boss_r_x, sy * boss_r_y, base_h - 0.5])
                cylinder(h = lid_t + 1.0, d = lid_screw_id);
            translate([sx * boss_r_x, sy * boss_r_y, total_h - lid_cb_depth])
                cylinder(h = lid_cb_depth + 0.5, d = lid_cb_dia);
        }

        // Centered debossed branding on clean solid face (0.7 mm deep -> 2.3 mm solid wall below)
        translate([0, 14.0, total_h - 0.7])
            linear_extrude(height = 1.0)
                text("EcoGrow Smart Care", size = 8.2, halign = "center", valign = "center",
                     font = "Liberation Sans:style=Bold");
        translate([0, 2.5, total_h - 0.7])
            linear_extrude(height = 1.0)
                text("v3.5  |  OUTDOOR IP65  |  6-CH", size = 4.4, halign = "center", valign = "center",
                     font = "Liberation Sans:style=Bold");

        // Bottom gland guide labels & downward arrows
        for (g = glands) {
            translate([g[0], -outer_h / 2 + 12.5, total_h - 0.7])
                linear_extrude(height = 1.0)
                    text(g[2], size = 3.4, halign = "center", valign = "center",
                         font = "Liberation Sans:style=Bold");
            translate([g[0], -outer_h / 2 + 6.5, total_h - 0.7])
                linear_extrude(height = 1.0)
                    polygon([[-2.4, 2.2], [2.4, 2.2], [0, -1.8]]);
        }
    }
}

// --- Simplified PCB mockup (fit verification only) ---
module pcb_mockup() {
    translate([0, 0, z_pcb_bot]) {
        color([0.10, 0.36, 0.18])
            difference() {
                translate([pcb_ox, pcb_oy, 0])
                    rbox(pcb_w, pcb_h, pcb_t, 2.0);
                for (p = pcb_holes)
                    translate([cx(p[0]), cy(p[1]), -0.5])
                        cylinder(h = pcb_t + 1.0, d = 3.2);
            }
        // 2.4 GHz PCB antenna
        color([0.85, 0.70, 0.25])
            translate([cx(102.0), cy(105.0), pcb_t])
                cube([15.5, 5.5, 0.2], center = true);
        // 6x Relays
        color([0.14, 0.42, 0.88])
            for (i = [0 : 5])
                translate([cx(17.08 + i * 21.2), cy(27.5), pcb_t + 7.9])
                    cube([15.4, 19.0, 15.8], center = true);
        // 6x Valve terminals
        color([0.16, 0.66, 0.26])
            for (i = [0 : 5])
                translate([cx(17.58 + i * 21.2), cy(5.5), pcb_t + 5.0])
                    cube([10.5, 10.0, 10.0], center = true);
        // 6x Soil sensor terminals
        color([0.16, 0.66, 0.26])
            for (i = [0 : 5])
                translate([cx(159.5), cy(92.5 - i * 12.0), pcb_t + 4.25])
                    cube([8.2, 10.6, 8.5], center = true);
        // J1 DC jack & J2 USB-C
        color([0.18, 0.18, 0.20])
            translate([cx(7.5), cy(90.25), pcb_t + 5.5]) cube([14.4, 9.0, 11.0], center = true);
        color([0.78, 0.80, 0.83])
            translate([cx(4.0), cy(62.0), pcb_t + 1.65]) cube([7.5, 8.9, 3.2], center = true);
        // Electrolytic caps
        color([0.75, 0.77, 0.80]) {
            translate([cx(49.6), cy(78.5), pcb_t]) cylinder(h = 10.0, d = 8.0);
            translate([cx(59.6), cy(78.5), pcb_t]) cylinder(h = 7.7,  d = 6.3);
        }
        // 8x Onboard Status LEDs (visible through recessed clear mica windows!)
        color([0.95, 0.16, 0.16])
            translate([led_pwr_pos[0], led_pwr_pos[1], pcb_t + 0.6])
                sphere(d = 3.4);
        color([0.12, 0.50, 1.00])
            translate([led_stat_pos[0], led_stat_pos[1], pcb_t + 0.6])
                sphere(d = 3.4);
        color([0.12, 0.90, 0.28])
            for (lx = led_rly_xs)
                translate([lx, led_rly_y, pcb_t + 0.6])
                    sphere(d = 3.4);
    }
}

// --- Top-level selection (sleek dark-slate base + silver-grey lid) ---
if (part == "base") {
    color([0.23, 0.28, 0.32])
        outdoor_base();
} else if (part == "lid") {
    color([0.76, 0.81, 0.84])
        translate([0, 0, -base_h])
            outdoor_lid();
} else if (part == "lid_bottom") {
    color([0.76, 0.81, 0.84])
        rotate([180, 0, 0])
            translate([0, 0, -total_h])
                outdoor_lid();
} else if (part == "gasket") {
    color([0.88, 0.24, 0.18])
        outdoor_gasket();
} else if (part == "assembled") {
    color([0.23, 0.28, 0.32])
        outdoor_base();
    pcb_mockup();
    color([0.88, 0.24, 0.18])
        translate([0, 0, base_h - gasket_depth])
            outdoor_gasket();
    // 100% solid opaque sealed lid (true-to-life closed outdoor box!)
    color([0.76, 0.81, 0.84])
        outdoor_lid();
} else if (part == "exploded") {
    color([0.23, 0.28, 0.32])
        outdoor_base();
    translate([0, 0, 18.0])
        pcb_mockup();
    color([0.88, 0.24, 0.18])
        translate([0, 0, 40.0])
            outdoor_gasket();
    color([0.76, 0.81, 0.84])
        translate([0, 0, 62.0])
            outdoor_lid();
}
